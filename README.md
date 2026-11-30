# JARVIS

Assistant personnel intelligent pour Windows, inspiré de l'expérience JARVIS.

## Vision

Construire un assistant de bureau capable de dialoguer naturellement, d'utiliser la voix, de mémoriser des informations utiles et d'interagir avec l'environnement Windows de manière contrôlée.

Le projet vise une architecture hybride : utiliser un modèle cloud pour les tâches qui nécessitent davantage de capacités et, lorsque c'est pertinent, des modèles locaux pour préserver la réactivité et limiter les échanges externes.

## Objectifs

- [ ] Conversation avec un assistant IA
- [ ] Architecture modulaire en TypeScript / Node.js
- [ ] Interface de bureau Windows
- [ ] Interaction vocale : transcription et synthèse
- [ ] Mémoire persistante
- [ ] Outils pour interagir avec Windows
- [ ] Intégration d'outils via MCP
- [ ] Permissions et confirmations pour les actions sensibles

## Architecture envisagée

Cette architecture est une première proposition et pourra évoluer au fil du développement.

- **Desktop** : application de bureau (Electron envisagé)
- **Core** : orchestration des conversations et des actions
- **AI** : abstraction des fournisseurs de modèles cloud et locaux
- **Voice** : reconnaissance et synthèse vocales
- **Memory** : stockage de la mémoire et du contexte
- **Tools** : actions autorisées sur le système
- **MCP** : connexion à des outils et services externes
- **Shared** : types, schémas et utilitaires communs

## Principes de sécurité

- Les demandes d'information et les opérations sans effet sur le système peuvent être exécutées directement.
- L'ouverture d'applications peut être soumise à une autorisation préalable.
- La lecture de fichiers doit rester limitée aux emplacements autorisés.
- Toute modification ou suppression de fichiers, commande système, installation ou action sensible doit demander confirmation.

## Stack envisagée

- TypeScript
- Node.js
- Electron
- SQLite
- Fournisseur IA cloud et modèle local (à sélectionner)
- Solutions de reconnaissance et de synthèse vocales (à sélectionner)

## Démarrage

Le dépôt contient pour le moment la documentation initiale du projet. Les choix techniques et les instructions d'installation seront précisés au fur et à mesure de l'implémentation.

## Feuille de route

1. Mettre en place le socle TypeScript et le cœur conversationnel.
2. Ajouter un fournisseur IA et une gestion de configuration sécurisée.
3. Ajouter la voix.
4. Développer les outils Windows avec un système de permissions.
5. Ajouter la mémoire persistante.
6. Construire l'interface de bureau.
7. Étendre les capacités avec MCP.

## Statut

Projet en phase de conception et de démarrage.
