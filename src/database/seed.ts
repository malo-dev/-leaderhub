// SEED — demo data, the same people and projects as in the Cadence mock-ups.
// Runs by itself on first start (when no account can log in yet), or by hand:
//   bun src/database/seed.ts            add the demo data if it is missing
//   bun src/database/seed.ts --bulk     also add 300 projects, thousands of tasks and
//                                       500 members, to try pagination and
//                                       virtualized lists with real volume

import { config } from "../config";
import { db } from "./connection";

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const FILLER_TITLES = [
  "Préparer l'ordre du jour du comité",
  "Relire le cahier des charges",
  "Mettre à jour la feuille de route",
  "Tester le parcours d'inscription",
  "Corriger les marges du pied de page",
  "Documenter la procédure de livraison",
  "Planifier l'atelier utilisateurs",
  "Vérifier les traductions",
  "Nettoyer les styles inutilisés",
  "Valider les icônes de navigation",
  "Écrire les tests de la page d'accueil",
  "Préparer la démonstration client",
  "Auditer les performances mobiles",
  "Rédiger le compte rendu de réunion",
];

export async function seedIfEmpty() {
  const { accounts } = db
    .query("SELECT count(*) AS accounts FROM users WHERE password_hash IS NOT NULL")
    .get() as { accounts: number };

  if (accounts > 0) return false;

  const passwordHash = await Bun.password.hash(config.seedPassword);

  db.transaction(() => {
    const addUser = db.query(
      `INSERT INTO users (name, email, role, status, is_owner, password_hash)
       VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
    );
    const user = (name: string, email: string, role: string, status: string, owner = 0) =>
      (addUser.get(name, email, role, status, owner, status === "Actif" ? passwordHash : null) as {
        id: number;
      }).id;

    const camille = user("Camille Laurent", "camille@atelier-nord.fr", "Admin", "Actif", 1);
    const lucas = user("Lucas Moreau", "lucas@atelier-nord.fr", "Chef de projet", "Actif");
    const alice = user("Alice Renaud", "a.renaud@nord-conseil.fr", "Client", "Invité");
    const thomas = user("Thomas Bernard", "thomas@atelier-nord.fr", "Contributeur", "Actif");

    const addProject = db.query(
      `INSERT INTO projects (name, code, description, status, due_date)
       VALUES (?, ?, ?, ?, ?) RETURNING id`,
    );
    const addMember = db.query("INSERT INTO project_members (project_id, user_id) VALUES (?, ?)");
    const addTask = db.query(
      `INSERT INTO tasks (project_id, number, title, description, column_key, tag, in_review, due_date, assignee_id, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    const year = new Date().getFullYear();
    const tags = ["Design", "Produit", "Tech"];

    /** Creates a project with `total` tasks, `done` of them finished. */
    function project(
      name: string,
      code: string,
      description: string,
      status: string,
      dueDate: string,
      members: number[],
      total: number,
      done: number,
      designed: [number, string, string | null, string, string, number, string, number][] = [],
    ) {
      const { id } = addProject.get(name, code, description, status, dueDate) as { id: number };
      for (const member of members) addMember.run(id, member);

      const used = new Set(designed.map((task) => task[0]));
      let position = 0;

      for (const [number, title, text, column, tag, review, due, assignee] of designed) {
        addTask.run(id, number, title, text, column, tag, review, due, assignee, position++);
      }

      // Fill up to `total` tasks with plausible ones.
      let doneLeft = done - designed.filter((task) => task[3] === "done").length;
      let number = 1;

      for (let created = designed.length; created < total; number++) {
        if (used.has(number)) continue;

        const column = doneLeft > 0 ? "done" : created % 2 === 0 ? "todo" : "doing";
        if (column === "done") doneLeft--;

        addTask.run(
          id,
          number,
          FILLER_TITLES[(number + id) % FILLER_TITLES.length]!,
          null,
          column,
          tags[number % 3]!,
          0,
          dueDate,
          members[number % members.length]!,
          position++,
        );
        created++;
      }

      const highest = Math.max(number - 1, ...used);
      db.query("UPDATE projects SET next_task_number = ? WHERE id = ?").run(highest + 1, id);
    }

    project(
      "Refonte Identité Studio", "CAD", "Sprint Q4 · Équipe produit", "Dans les temps",
      `${year}-12-14`, [camille, lucas], 18, 12,
      [
        [14, "Finaliser la grille typographique", "Vérifier les contrastes sur fond clair avant revue client.", "todo", "Design", 0, `${year}-12-12`, camille],
        [16, "Rédiger les notes de version", "Synthèse des changements pour la livraison Q4.", "todo", "Produit", 0, `${year}-12-15`, lucas],
        [18, "Flux de déconnexion sécurisé", "Invalider le jeton de session et rediriger vers l'accueil.", "doing", "Tech", 1, iso(new Date()), camille],
        [19, "Optimiser le chargement des polices", null, "doing", "Tech", 0, `${year}-12-13`, lucas],
        [11, "Définir les jetons de couleur Cobalt Ink", null, "done", "Design", 0, `${year}-12-08`, camille],
      ],
    );
    project(
      "Portail Client Nord", "PCN", "Suivi client · Livraison décembre", "En revue",
      `${year}-12-18`, [camille, alice], 10, 8,
    );
    project(
      "Application Mobile V2", "APP", "Produit · iOS & Android", "Dans les temps",
      `${year}-12-22`, [lucas, thomas], 14, 5,
    );
    project(
      "Audit Accessibilité WCAG", "WCG", "Mission solo · Conformité AA", "Planifié",
      `${year + 1}-01-04`, [camille], 6, 2,
    );
  })();

  return true;
}

/** Adds a lot of rows, to see pagination and virtualization at work. */
function seedBulk() {
  const users = db.query("SELECT id FROM users WHERE password_hash IS NOT NULL").all() as {
    id: number;
  }[];
  const statuses = ["Dans les temps", "En revue", "Planifié"];
  const columns = ["todo", "doing", "done"];
  const tags = ["Design", "Produit", "Tech"];

  db.transaction(() => {
    const firstNames = ["Nadia", "Hugo", "Inès", "Paul", "Sarah", "Malik", "Léa", "Omar", "Julie", "Yanis"];
    const lastNames = ["Benali", "Durand", "Petit", "Roux", "Lefèvre", "Garcia", "Fontaine", "Marchand"];

    for (let i = 0; i < 500; i++) {
      const name = `${firstNames[i % firstNames.length]} ${lastNames[i % lastNames.length]} ${i + 1}`;
      db.query("INSERT INTO users (name, email, role, status) VALUES (?, ?, 'Contributeur', 'Invité')").run(
        name,
        `membre${i + 1}@exemple.fr`,
      );
    }

    const existing = (db.query("SELECT count(*) AS n FROM projects").get() as { n: number }).n;

    for (let i = 0; i < 300; i++) {
      const due = new Date();
      due.setDate(due.getDate() + (i % 90));
      const code = (existing + i).toString(36).toUpperCase().padStart(4, "Z").slice(-4);

      const { id } = db
        .query(
          `INSERT INTO projects (name, code, description, status, due_date, next_task_number)
           VALUES (?, ?, ?, ?, ?, 8) RETURNING id`,
        )
        .get(`Projet de démonstration ${i + 1}`, code, "Données de test", statuses[i % 3]!, iso(due)) as {
        id: number;
      };

      db.query("INSERT INTO project_members (project_id, user_id) VALUES (?, ?)").run(
        id,
        users[i % users.length]!.id,
      );

      for (let n = 1; n <= 7; n++) {
        db.query(
          `INSERT INTO tasks (project_id, number, title, column_key, tag, due_date, assignee_id, position)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(id, n, FILLER_TITLES[(n + i) % FILLER_TITLES.length]!, columns[n % 3]!, tags[n % 3]!, iso(due), users[n % users.length]!.id, n);
      }
    }

    // And one very long board: 1 500 extra cards on the first project.
    const first = db.query("SELECT id, next_task_number FROM projects ORDER BY id LIMIT 1").get() as {
      id: number;
      next_task_number: number;
    };

    for (let n = 0; n < 1500; n++) {
      db.query(
        `INSERT INTO tasks (project_id, number, title, column_key, tag, assignee_id, position)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(first.id, first.next_task_number + n, `${FILLER_TITLES[n % FILLER_TITLES.length]} (${n + 1})`, columns[n % 3]!, tags[n % 3]!, users[n % users.length]!.id, 1000 + n);
    }

    db.query("UPDATE projects SET next_task_number = next_task_number + 1500 WHERE id = ?").run(first.id);
  })();
}

// Run directly from the terminal.
if (import.meta.main) {
  const created = await seedIfEmpty();
  console.log(created ? "Données de démonstration créées." : "Données de démonstration déjà présentes.");

  if (Bun.argv.includes("--bulk")) {
    seedBulk();
    console.log("Données en volume ajoutées : 500 membres, 300 projets, 3 600 tâches.");
  }

  console.log(`Compte : camille@atelier-nord.fr  ·  mot de passe : ${config.seedPassword}`);
}
