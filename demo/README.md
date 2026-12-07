`index.html` is the built preview: open it in any browser, no server needed.
It is `template.html` with the backend's ETA engine bundled in:

    npx esbuild engine-entry.js --bundle --format=iife --global-name=Engine --minify --outfile=engine.js
    # then replace /*ENGINE*/ in template.html with engine.js
