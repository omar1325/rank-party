# Rank Party

This folder is ready for GitHub Pages. The built site uses index.html, style.css, config.js and app.js. Keep them together in the repository root. No GitHub Actions workflow or build step is required.

## Turn on multiplayer

1. Create a dedicated project at https://supabase.com/dashboard or use an empty project. Keep the database password private.
2. In SQL Editor choose New query, paste all of setup.sql, and run once.
3. In Connect, copy the project URL and the publishable key starting with sb_publishable_. Edit config.js, filling in the two empty strings. Do not use a database password, secret or service_role key.
4. At https://github.com/new create a public repository named rank-party. Upload this folder's contents, including index.html at the top level. Commit to main. If you already uploaded the Cloudflare version, use a separate repository for this version.
5. In Settings > Pages, choose Deploy from a branch, main, / (root), Save. Open the URL GitHub shows when deployment finishes.
6. Look for Live. Try New list, paste an image and use Invite friends. Open the copied link in another browser, move an item and allow a few seconds for the first window to update.

## Privacy and costs

Anyone with a room URL can read the room history and make edits, including resets. Use this for casual rankings only. Images are compressed and saved with edit history. Removing an item hides it from the board but does not erase its history. There is no sign-in or abuse protection. Monitor database and bandwidth usage before sharing broadly. The client polls about every 2.5 seconds per visible tab.

With both config fields empty, the app runs in local preview mode. Preview data and the previous Cloudflare site's data do not migrate. Create a fresh room after setup.

## Rebuild after editing source/main.tsx

Use Node.js and run these commands from the extracted directory. No rebuild is needed for config.js or style.css changes.

    npm install --no-save react@19 react-dom@19 lucide-react@1 esbuild
    npx esbuild source/main.tsx --bundle --minify --jsx=automatic --legal-comments=inline --outfile=app.js

Only publish the site files, never node_modules or credentials.
