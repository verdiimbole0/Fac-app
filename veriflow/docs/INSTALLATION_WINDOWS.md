# VERIFLOW — Installation sous Windows, construction, signature et mises à jour

## 1. Installer l'application de bureau

Configuration minimale : Windows 10 ou 11 (64 bits), 4 Go de RAM, 500 Mo d'espace disque. Aucun accès Internet n'est nécessaire pour l'installation ni pour l'utilisation.

1. Récupérez l'installateur auprès de votre administrateur :
   - `VERIFLOW-Setup-<version>.exe` : installation pour l'utilisateur courant, sans droits administrateur ; le dossier d'installation peut être choisi ;
   - ou `VERIFLOW-<version>.msi` : installation pour tous les utilisateurs du poste, déployable par GPO ou Intune.
2. **Vérifiez l'empreinte** du fichier avant de l'exécuter. Elle doit être identique à celle du fichier `SHA256SUMS.txt` publié avec les installateurs :
   ```powershell
   Get-FileHash .\VERIFLOW-Setup-1.0.0.exe -Algorithm SHA256
   ```
3. Si l'installateur est signé, Windows affiche l'éditeur. S'il ne l'est pas, SmartScreen avertit (« éditeur inconnu ») : n'installez que si l'empreinte correspond.
4. Au premier lancement, créez le compte administrateur du poste. **Notez la clé de récupération** affichée une seule fois et conservez-la hors du PC, sous enveloppe ou dans un coffre.

Données : `%APPDATA%\VERIFLOW\data\` (base chiffrée, pièces chiffrées, coffre de clés). La désinstallation **ne supprime pas** ces données. Pour les effacer, supprimez ce dossier après avoir fait une sauvegarde.

## 2. Construire les installateurs

La construction se fait **sur Windows** : les modules natifs (SQLite chiffrée, Argon2) sont propres à chaque système.

```powershell
npm ci --ignore-scripts
```

```powershell
node node_modules/electron/install.js
```

```powershell
npm run dist:win
```

Résultats dans `release\` : `VERIFLOW-Setup-<version>.exe` et `VERIFLOW-<version>.msi`.

Ce que fait `dist:win` :

1. Il compile l'interface, l'application et le serveur.
2. Il prépare `apps/desktop/app` avec les seules dépendances d'exécution (binaires natifs préconstruits, aucun script tiers exécuté).
3. Il appelle electron-builder avec `apps/desktop/electron-builder.yml`.

Les fusibles Electron de sécurité sont alors appliqués :

- pas d'exécution comme Node ;
- pas de `NODE_OPTIONS` ni d'options d'inspection ;
- vérification de l'intégrité de l'archive ;
- chargement depuis l'archive uniquement.

**Intégration continue** : `.github/workflows/veriflow-windows.yml` exécute ces étapes sur `windows-latest` à chaque modification :

1. Audit des dépendances, typage, tests et E2E Windows de l'application réelle et du serveur.
2. Construction des installateurs.
3. Publication des installateurs et de `SHA256SUMS.txt` comme artefacts.

## 3. Signature de code (Authenticode)

Aucun certificat n'est stocké dans le dépôt. Deux options :

- **Certificat PFX** (OV/EV) : enregistrez-le en base64 dans le secret de dépôt `WIN_CSC_LINK`, et son mot de passe dans `WIN_CSC_KEY_PASSWORD`. La chaîne CI signe alors automatiquement les installateurs et l'exécutable en SHA-256. En local : variables d'environnement `CSC_LINK` et `CSC_KEY_PASSWORD`.
- **Azure Trusted Signing** ou HSM : configurez `win.azureSignOptions` (ou un `sign` personnalisé) dans `electron-builder.yml`, conformément à la documentation d'electron-builder.

Après la signature, vérifiez le résultat :
```powershell
Get-AuthenticodeSignature .\release\VERIFLOW-Setup-1.0.0.exe
```

## 4. Mises à jour

La mise à jour automatique n'est **pas activée** (`publish: null`) : un poste hors ligne ne doit dépendre d'aucun service distant. Procédure :

1. Incrémentez `version` dans `package.json`, construisez, signez et publiez les installateurs avec leurs empreintes.
2. Sur chaque poste, **faites une sauvegarde** (Paramètres > Sauvegarde), puis exécutez le nouvel installateur. Les données sont conservées.
3. Au démarrage, les migrations de base sont appliquées automatiquement, dans une transaction, après un contrôle d'intégrité. En cas d'échec, la base n'est pas modifiée et un message explicite s'affiche.

Pour un déploiement en entreprise, distribuez le `.msi` par GPO ou Intune.

## 5. Installer le serveur en ligne (facultatif)

Le serveur fournit l'interface web et la synchronisation des postes. Il fonctionne sous Windows Server ou Linux, avec Node.js 22 ou plus.

```bash
npm ci --ignore-scripts && npm run build
```

Copiez `apps/server/dist/`. Il contient `server.cjs` et l'interface web `web/`. Les dépendances d'exécution `better-sqlite3-multiple-ciphers` et `@node-rs/argon2` doivent être installées à côté.

Configuration : copiez `.env.example` hors du dépôt et renseignez au minimum :

| Variable | Valeur |
|---|---|
| `VERIFLOW_SERVER_MASTER_KEY` | `openssl rand -hex 32`. **Sa perte rend les données du serveur illisibles** : conservez-en une copie hors ligne. |
| HTTPS | `VERIFLOW_TLS_CERT` + `VERIFLOW_TLS_KEY`, **ou** `VERIFLOW_TRUST_PROXY=1` derrière un proxy inverse HTTPS. Sans l'un des deux, le serveur refuse de démarrer. |
| `VERIFLOW_BOOTSTRAP_ADMIN` / `VERIFLOW_BOOTSTRAP_PASSWORD` | au premier démarrage seulement, puis retirez le mot de passe de l'environnement |

```bash
node server.cjs
```

Exécutez le serveur sous un compte de service dédié, avec un dossier de données accessible à ce seul compte, derrière un pare-feu. Activez ensuite la double authentification du compte administrateur : Paramètres > Mon compte.

**Associer un poste** : sur le poste, ouvrez Paramètres > Synchronisation.

- « Associer » publie l'organisation du poste sur le serveur.
- « Rejoindre une organisation du serveur » permet à un autre poste de rejoindre une organisation existante, à l'aide de son identifiant affiché sur le premier poste.
