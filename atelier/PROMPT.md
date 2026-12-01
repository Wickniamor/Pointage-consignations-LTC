# Prompt de création — Atelier de pointage LTC

Tu développes une application web de pointage en français pour Le Timbre Classique. L’équipe manipule plusieurs milliers de lots philatéliques après une vente. Une personne scanne une pile à la douchette, identifie la consignation où ranger chaque lot, vérifie les écarts puis prépare la prochaine vente. Livre une application statique autonome, publiée à une adresse GitHub Pages distincte, et son code. Les données métier restent dans le navigateur. Utilise des données fictives pour les démonstrations.

## Poste de travail

Inspire-toi de l’organisation du logiciel LTC Pointage Lots de RottweilerT. Utilise un bandeau bleu, une navigation lisible, une zone de lecture bien visible et des résultats compréhensibles même sans couleur. Prévois quatre espaces reliés au même inventaire : Pointage par consignation, Tri automatique, Prix, Ventes. Dans le pointage, montre le résultat avant les statistiques, les prochains lots attendus, la progression par format si la colonne existe, et les derniers pointages. Un clic sur un lot ouvre sa fiche. Une recherche transversale doit retrouver le lot même si une autre consignation est ouverte. Affiche sa consignation réelle, son reçu, son statut, ses ventes et ses lectures datées, y compris les annulations.

## Importer et préparer

Lis les fichiers XLS et XLSX localement, y compris un fichier de toutes les consignations. Laisse choisir la feuille, la ligne des en-têtes et les associations. Reconnais idlot, numéro de lot, reçu, consignation, statut, vente, paiement et expédition. Conserve les colonnes brutes pour les exports, notamment le prix ou l’estimation. Propose explicitement d’extraire une vente reconnaissable d’un statut combiné tel que « Invendu – VO 246 ». Conserve les valeurs ambiguës et les ventes déjà renseignées. Traite les identifiants comme du texte et préserve les zéros initiaux. Signale les numéros invalides, les doublons source et les consignations absentes.

Propose des règles ajustables de présence physique selon le statut, le paiement, l’expédition et la présence d’une vente. Un lot invendu peut être attendu. Un lot vendu, payé ou expédié rencontré physiquement doit ressortir immédiatement. Un conflit de statuts mérite une vérification. La vente vide seule ne suffit pas à déterminer le statut.

## Pointer et rapprocher

Accepte six chiffres, avec ou sans préfixe LOT, y compris en minuscules. Valide par Entrée et accepte une liste collée. Une case individuelle enregistre immédiatement le pointage manuel. Permets de sélectionner tous les lots du filtre, sur toutes ses pages, puis de valider le groupe. Dans une consignation ciblée, un lot d’une autre consignation est un lot en trop : indique où il appartient. Dans une pile mélangée, attribue chaque lecture à sa consignation réelle ; isole les références inconnues ou ambiguës. Une session clôturée doit rester protégée.

Enregistre les lectures et leurs corrections, offre un signal sonore optionnel, un commentaire et une annulation. Compte une seule fois les présences conformes. Sépare les catégories d’écarts avec leur motif. Affiche les restants pendant le pointage et les manquants dès la clôture. Permets la réouverture. Le bilan par consignation et le bilan général doivent détailler lot, reçu, consignation contrôlée, consignation réelle, vente, statut et date lorsqu’ils sont connus. Maintiens une seule logique de rapprochement pour les saisies individuelles, collectives et à la douchette.

## Préparer prix, ventes et fichiers

Applique une baisse en pourcentage au prix importé selon trois périmètres : tous les lots de la consignation, les attendus ou uniquement les pointés confirmés. Calcule sans erreur d’arrondi monétaire et arrondis le résultat au multiple de 5 € supérieur ou égal, sans décimales. Par exemple 23 devient 25, 47 devient 50 et 50 reste 50. Simule, affiche avant/après et les exclusions, puis fais valider avant export. Une deuxième simulation repart du prix importé.

Permets de créer, renommer et retirer des ventes de destination. Affecte une vente aux lots confirmés ou aux lots d’un barème validé. À l’export, propose les affectations individuelles, la vente d’origine ou une destination commune. Le changement de vente fonctionne avec ou sans changement de prix. Exporte uniquement les pointés si demandé, avec choix des confirmés seuls ou des anomalies incluses. Fournis aussi le bilan global et le rapport de tri. Pour Sellof, charge un modèle fourni par l’équipe et conserve la feuille, l’ordre et les intitulés de colonnes choisis. Valide les associations indispensables. Distingue la vérification du fichier généré du test réel d’import dans Sellof.

## Reprise et recette

Sauvegarde sur l’appareil avec un espace propre à cette nouvelle application. Propose sauvegarde et restauration JSON. Demande confirmation avant remplacement ou effacement. Vérifie sur un classeur fictif contenant deux consignations, un zéro initial, deux formats, une vente vide, un lot expédié et un statut combiné. Teste le pointage individuel et groupé, le double scan, le lot en trop, le code inconnu, la clôture, la reprise après rechargement et la recherche inter-consignations. Rouvre un fichier Excel exporté pour contrôler la sélection, la vente et le prix réellement écrits. Fournis le lien d’ouverture, le lien du code et les limites des vérifications effectuées.
