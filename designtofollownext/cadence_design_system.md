---
name: "Cadence"
description: "Système de design minimaliste et architectural pour l'application de gestion de projet Cadence."
---

## Overview

**Cadence** est une application web de gestion de projet pensée pour les indépendants, les petites équipes produit et les agences qui recherchent la clarté absolue. L'interface privilégie l'espace négatif, une hiérarchie typographique nette et un **Glassmorphisme Multicolore** lumineux afin que chaque projet, colonne Kanban et action reste immédiatement lisible sur des surfaces givrées.

Le style associe des halos multicolores doux (bleu cobalt, lavande, pêche, menthe) à des panneaux translucides (`backdrop-blur-xl`), des bordures spéculaires blanches et une micro-copie française directe et posée.

## Colors

La palette repose sur un bleu cobalt profond (`primary`) et des halos multicolores pastel (`mesh-blue`, `mesh-lavender`, `mesh-peach`, `mesh-teal`, `mesh-rose`) visibles en transparence derrière des surfaces de verre givré. Les accents multicolores (`accent-indigo`, `accent-teal`, `accent-coral`, `accent-plum`) identifient les projets, pôles et colonnes.

```yaml
colors:
  mesh-blue: "#DBEAFE"
  mesh-lavender: "#EDE9FE"
  mesh-peach: "#FFEDD5"
  mesh-teal: "#CCFBF1"
  mesh-rose: "#FCE7F3"
  accent-indigo: "#4338CA"
  accent-teal: "#0F766E"
  accent-coral: "#C2410C"
  accent-plum: "#7E22CE"
  success: "#166534"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#92400E"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#00288E"
    on-primary: "#FFFFFF"
    primary-container: "#1E40AF"
    on-primary-container: "#A8B8FF"
    secondary: "#006398"
    on-secondary: "#FFFFFF"
    secondary-container: "#5BB8FE"
    on-secondary-container: "#00476E"
    tertiary: "#611E00"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#872D00"
    on-tertiary-container: "#FFA583"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FBF8FF"
    on-background: "#1A1B22"
    surface: "#FBF8FF"
    surface-dim: "#DAD9E3"
    surface-bright: "#FBF8FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F4F2FC"
    surface-container: "#EEEDF7"
    surface-container-high: "#E8E7F1"
    surface-container-highest: "#E3E1EB"
    on-surface: "#1A1B22"
    surface-variant: "#E1E1F2"
    on-surface-variant: "#444653"
    outline: "#757684"
    outline-variant: "#C4C5D5"
    inverse-surface: "#2F3037"
    inverse-on-surface: "#F1F0FA"
    inverse-primary: "#B8C4FF"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#B8C4FF"
    on-primary: "#002584"
    primary-container: "#1E40AF"
    on-primary-container: "#A8B8FF"
    secondary: "#93CCFF"
    on-secondary: "#003351"
    secondary-container: "#3198DC"
    on-secondary-container: "#001221"
    tertiary: "#FFB59A"
    on-tertiary: "#5A1B00"
    tertiary-container: "#872D00"
    on-tertiary-container: "#FFA583"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#12131A"
    on-background: "#E3E1EB"
    surface: "#12131A"
    surface-dim: "#12131A"
    surface-bright: "#383940"
    surface-container-lowest: "#0D0E14"
    surface-container-low: "#1A1B22"
    surface-container: "#1E1F26"
    surface-container-high: "#282A31"
    surface-container-highest: "#33343C"
    on-surface: "#E3E1EB"
    surface-variant: "#444653"
    on-surface-variant: "#C4C5D5"
    outline: "#8E909F"
    outline-variant: "#444653"
    inverse-surface: "#E3E1EB"
    inverse-on-surface: "#2F3037"
    inverse-primary: "#3755C3"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

La hiérarchie associe **Wix Madefor Display** pour les titres (approche géométrique nette et resserrée), **Instrument Sans** pour l'ensemble du texte courant et des contrôles d'interface, et **Spline Sans Mono** pour les identifiants de tickets, compteurs et raccourcis clavier.

```yaml
typography:
  display-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 46px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

L'application utilise une grille fluide sur **4px / 8px** avec des marges généreuses de type galerie (`Airy Gallery`) : 32px à 48px de respiration autour des formulaires et des zones focales, et un espacement régulier de 12px à 16px à l'intérieur des cartes et colonnes Kanban.

- **Desktop (>= 1024px)** : Disposition asymétrique pour l'authentification (45% formulaire / 55% aperçu tonal) et coque applicative avec barre latérale fine (`240px`) + canevas Kanban fluide pour l'espace de travail.
- **Mobile (< 768px)** : Passage en colonne unique fluide, masquage de l'aperçu décoratif d'authentification et navigation latérale repliable.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

La profondeur repose sur une approche **Glassmorphisme Multicolore** : un canevas ambiant aux halos multicolores doux surmonté de panneaux translucides (`bg-light-surface-container-lowest/75 backdrop-blur-xl`) encadrés d'une bordure spéculaire blanche de `1px` (`border-light-surface-container-lowest/80`) et d'une ombre ambiante diffuse (`0 8px 32px rgba(30, 64, 175, 0.08)`).

## Shapes

Les rayons d'angles distinguent les conteneurs des contrôles interactifs : `12px` (`md`) pour les cartes Kanban et panneaux principaux, `8px` (`DEFAULT`) pour les boutons, champs de saisie et éléments de menu, et `9999px` (`full`) pour les avatars et pastilles de statut.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Le mouvement est vif, précis et discret. Les retours d'état (survol, focus, validation) s'exécutent en `120ms` tandis que l'apparition de tiroirs ou menus prend `220ms` avec décélération douce. Aucune animation décorative ou boucle infinie n'est utilisée, et `prefers-reduced-motion` est systématiquement respecté.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Ton** : Calme, précis, architectural — jamais familier ni verbeux. On évite les slogans marketing (« Révolutionnez votre productivité ») au profit de phrases courtes et utiles.
- **Casse** : Casse de phrase (*Sentence case*) pour tous les titres, libellés de boutons, colonnes Kanban et éléments de menu.
- **Libellés d'action** : Verbes à l'infinitif ou nominaux clairs décrivant l'action (« Se connecter », « Créer une tâche », « Se déconnecter »), jamais « OK » ou « Valider ».
- **Données & dates** : Format français sobre (`12 déc.`, `09:30`), identifiants mono courts (`CAD-14`, `CAD-18`), prénoms et noms réalistes.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
