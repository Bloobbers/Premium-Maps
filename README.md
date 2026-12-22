# Premium Maps

A browser-based travel map with:
- World map and pointer-coordinate readout
- Shared admin-curated places (national parks, cities, landmarks, natural wonders)
- Accounts with private visited and bucket-list places
- Dark/light theme toggle
- Supabase Auth + Postgres Row Level Security
- GitHub Pages hosting; no local installation required

## 1. Create the Supabase project

1. Open https://supabase.com and create a project.
2. Save the database password somewhere safe.
3. Wait for the project to finish provisioning.
4. Open **SQL Editor** → **New query**.
5. Open `supabase/schema.sql` from this repository, copy all its contents, paste into SQL Editor, and click **Run**.
6. Open **Project Settings** → **API** (or **Data API / API Keys**, depending on the dashboard layout).
7. Copy the **Project URL** and the browser-safe **publishable key** (or legacy `anon` key). Never use the `service_role` or secret key in browser code.

## 2. Add the site configuration

1. In the GitHub repository, choose **Add file** → **Create new file**.
2. Name it `config.js` (same folder as `index.html`).
3. Copy the contents of `config.js.example`.
4. Replace the URL and key placeholders with your Supabase Project URL and publishable/anon key.
5. Commit the file.

The publishable/anon key is designed to be used in a browser. Database security depends on the Row Level Security policies in `schema.sql`. Never put a service-role/secret key in GitHub Pages or `config.js`.

## 3. Turn on GitHub Pages

1. Push the files in this project to the root of your GitHub repository.
2. Open the repository's **Settings** → **Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose branch `main` and folder `/ (root)`, then **Save**.
5. Wait for GitHub to publish the site. The Pages screen shows the website URL.

## 4. Create your account and make it admin

1. Open your published Premium Maps site.
2. Click **Sign in** → **Create an account**.
3. Register with your email and a strong, unique password.
4. If email confirmation is enabled, confirm the email, then sign in.
5. In Supabase, open **SQL Editor** → **New query**.
6. Paste this, replacing the email with the exact account email:

```sql
update public.profiles
set is_admin = true
where id = (
  select id from auth.users
  where email = 'YOUR_EMAIL_HERE'
);
```

7. Run it, then sign out and sign back in to refresh admin access.

## 5. Add your first places

- Personal: sign in, click **+ Add**, select “I've been” or “Bucket list”.
- Shared: sign in as the admin, use **Admin tools** → **Add map location**.
- Click the map to fill latitude/longitude before opening the add form, or enter coordinates manually.
- Hover over the map to see coordinates.

## Notes and next improvements

- The starter app supports adding and viewing locations. Editing/deleting UI, image uploads, date fields, country outlines, and geocoding/search-by-address are good next features.
- The current search box filters shared locations already loaded from Supabase; it is not a global address search yet.
- OpenStreetMap's public tile servers are suitable for prototypes and light personal use; for a popular public site, choose a tile provider and follow its usage policy.
- Supabase email confirmation and allowed redirect URLs should be configured under **Authentication** settings to include your GitHub Pages URL.
