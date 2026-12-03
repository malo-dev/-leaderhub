// WEBVIEW — drive a hidden ("headless") browser from Bun: open a page, click,
// read what is on it, take a screenshot. Experimental API.
// On Windows it uses the Edge that is already installed.
//
// Start the API first (bun run dev), then run:  bun scripts/webview.ts

const url = `https://localhost:${Bun.env.PORT || 3000}/dashboard`;

// "await using" closes the browser automatically at the end of the script.
await using view = new Bun.WebView({ width: 1280, height: 800 });

try {
  await view.navigate(url);
} catch (error) {
  console.error(`Impossible d'ouvrir ${url} : ${(error as Error).message}`);
  console.error("Le serveur est-il démarré (bun run dev) ?");
  process.exit(1);
}

console.log("Page ouverte :", view.url);
console.log("Titre        :", view.title);

// evaluate() runs JavaScript inside the page and returns the result.
const routes = await view.evaluate(
  "[...document.querySelectorAll('#routes .item')].map(el => el.querySelector('.method').textContent + ' ' + el.querySelector('.path').textContent)",
) as string[];
console.log("Routes       :", routes.length, "affichées, dont", routes.slice(0, 3).join(", "));

// click() behaves like a real user: here, the "Envoyer" button.
await view.click("#send");
await Bun.sleep(1000); // leave time for the API to answer

const status = await view.evaluate("document.querySelector('#status').textContent");
console.log("Réponse API  :", status);

// screenshot() returns the image of the page.
await Bun.write("./scripts/dashboard.png", await view.screenshot());
console.log("Capture      : scripts/dashboard.png");
