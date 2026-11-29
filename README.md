# Sushi Garden — boutique et gestion

Application Next.js / PostgreSQL pour une boutique de sushi avec livraison limitée aux communes de la wilaya d’Alger et retrait sur place.

## Première configuration

1. Configurer `DATABASE_URL` et un `ADMIN_SETUP_TOKEN` long et aléatoire dans les variables d’environnement du serveur. Un code unique a été généré dans le fichier `.env` de cet environnement ; le remplacer par un nouveau secret au déploiement.
2. Installer les dépendances puis appliquer le schéma avec `npx drizzle-kit push`. Au premier accès à la boutique, le catalogue et les zones initiales sont créés automatiquement.
3. Ouvrir `/gestion-privee`, saisir le code `ADMIN_SETUP_TOKEN` et créer un mot de passe administrateur d’au moins 12 caractères. Cette configuration est à usage unique ; elle ne permet plus de créer un autre compte une fois le premier enregistré. Ne jamais publier le code de configuration.
4. Dans les paramètres, renseigner les véritables coordonnées BaridiMob, les horaires et les médias. Vérifier impérativement les prix, produits, promotions, communes, frais et délais initiaux avant toute ouverture commerciale : ce sont des valeurs configurables, non des tarifs définitifs.
5. Définir `NEXT_PUBLIC_SITE_URL` avec l’URL publique HTTPS pour les métadonnées de partage.

## Paiement et sécurité

Les commandes sont recalculées côté serveur. Les justificatifs BaridiMob sont enregistrés dans PostgreSQL et ne sont accessibles que par une session administrateur authentifiée. Leur dépôt ne confirme jamais un virement : l’équipe doit vérifier le paiement indépendamment avant de le confirmer ou de le refuser dans la commande. Les sessions utilisent un cookie HTTP-only et expirent après 12 heures. Les fichiers de catalogue et les justificatifs sont stockés dans la base ; prévoir des sauvegardes et une capacité adaptée.

Les communes proposées sont limitées à une liste de communes de la wilaya d’Alger ; seules les zones activées dans la gestion peuvent être sélectionnées à la commande. Les frais et délais sont modifiables par zone.

## Commandes utiles

- `npm run build` : compilation de production.
- `npx drizzle-kit push` : application du schéma à la base configurée.
- `/api/health` : contrôle de disponibilité de l’application et de PostgreSQL.
