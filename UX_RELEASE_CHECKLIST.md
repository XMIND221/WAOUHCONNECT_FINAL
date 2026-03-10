# WAOUH CONNECT - UX Release Hardening Checklist

## 1) Accessibilite et lisibilite

- Verifier que chaque bouton principal est lisible en plein soleil (contraste).
- Verifier que les labels de formulaires sont clairs et visibles.
- Verifier que les cibles tactiles critiques sont >= 44px.
- Verifier la navigation clavier sur web/PWA (Tab, Enter, Escape).

## 2) Etats UX standardises

- Verifier sur chaque module la presence des etats: loading, empty, error, success.
- Verifier que les messages d'erreur sont compréhensibles pour un utilisateur non technique.
- Verifier que les succes affichent un feedback immediat (toast ou carte success).

## 3) Navigation et orientation utilisateur

- Verifier le header de section (titre + breadcrumb) sur tous les ecrans.
- Verifier la coherence du menu lateral (etat actif, transitions, permissions role).
- Verifier les retours de navigation principaux (dashboard -> module -> retour).

## 4) Notifications et priorisation

- Verifier le centre de notifications par priorite: Urgent / Aujourd'hui / Info.
- Verifier les filtres: Non lues, Alertes, Rappels, Toutes.
- Verifier le marquage unitaire et global comme lu.
- Verifier reception temps reel de nouvelles notifications.

## 5) Rapports journaliers obligatoires

- Verifier qu'un utilisateur non directeur est bloque tant que le rapport du jour n'est pas envoye.
- Verifier que le bouton affiche bien "Envoyer rapport".
- Verifier qu'une notification est envoyee au directeur apres envoi du rapport.
- Verifier les rappels automatiques (fonction SQL + cron actif en prod).

## 6) PWA et experience web

- Verifier que le lien PWA est partageable et ouvre l'application correctement.
- Verifier "Ajouter a l'ecran d'accueil" sur Android et iOS.
- Verifier comportement responsive desktop/tablette/mobile.

## 7) Smoke test final avant go-live

- Parcours complet: login -> dashboard -> messages -> taches -> fichiers -> notifications -> rapports -> CRM -> profil.
- Aucun crash, aucun freeze, aucune page blanche.
- Lint et typecheck doivent rester verts avant publication.

## 8) Lot 5 - QA premium (termine)

- Interactions principales en `ScalePressable` avec feedback press uniforme.
- Labels d'accessibilite ajoutes sur actions rapides Dashboard/WorkHub.
- Etats d'accessibilite (`disabled`, `selected`) normalises sur filtres et cartes interactives.
- Verification technique: lint + typecheck verts.
