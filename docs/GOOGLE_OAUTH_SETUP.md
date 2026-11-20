# Configuration Google OAuth 2.0 / OpenID Connect (USMBA)

L'authentification institutionnelle de **GCD USMBA** utilise **Google OAuth 2.0 + OpenID Connect** avec vérification cryptographique côté serveur (`google-auth-library` : signature, `iss`, `aud`, `exp`, `nonce`, `email_verified` et domaine `@usmba.ac.ma`).

## 1. Créer les identifiants OAuth sur Google Cloud Console

1. Ouvrez [Google Cloud Console — Identifiants](https://console.cloud.google.com/apis/credentials).
2. Configurez l'**écran de consentement OAuth** (`APIs & Services → OAuth consent screen`) :
   - Type d'utilisateur : **Interne** (si votre projet est dans l'organisation Google Workspace `@usmba.ac.ma`) ou **Externe** (en ajoutant vos comptes `@usmba.ac.ma` aux utilisateurs testeurs si l'application n'est pas encore publiée).
   - Scopes : `openid`, `email`, `profile`.
3. Cliquez sur **Créer des identifiants → ID client OAuth** (Type : **Application Web**).
4. Ajoutez les **Origines JavaScript autorisées** :
   - `http://localhost:3000`
   - `https://ais-dev-mbtpjuhpofl5uex4phbaed-153053650861.europe-west1.run.app`
   - `https://ais-pre-mbtpjuhpofl5uex4phbaed-153053650861.europe-west1.run.app`
5. Ajoutez les **URI de redirection autorisés** :
   - `http://localhost:3000/auth/callback`
   - `https://ais-dev-mbtpjuhpofl5uex4phbaed-153053650861.europe-west1.run.app/auth/callback`
   - `https://ais-pre-mbtpjuhpofl5uex4phbaed-153053650861.europe-west1.run.app/auth/callback`

## 2. Configurer les variables d'environnement

Renseignez ces variables dans les **Secrets** de Google AI Studio (ou dans votre fichier `.env` local) :

```env
GOOGLE_CLIENT_ID="votre-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="votre-client-secret"
SESSION_SECRET="chaine-aleatoire-64-caracteres"
ALLOWED_EMAIL_DOMAIN="usmba.ac.ma"
```

## 3. Sécurité côté serveur

- Signature, émetteur (`accounts.google.com`), audience (`GOOGLE_CLIENT_ID`), expiration, `nonce` et `email_verified === true` sont vérifiés côté serveur.
- Seules les adresses vérifiées se terminant strictement par `@usmba.ac.ma` sont acceptées.
- Les cookies de session utilisent `HttpOnly`, `Secure` (en HTTPS) et `SameSite=None` pour fonctionner dans le contexte sécurisé du navigateur.
- Aucun mot de passe Google n'est jamais enregistré.
