import fs from 'node:fs';
import path from 'node:path';

function buildOfflineHtml() {
  const distDir = path.resolve('dist');
  const publicDir = path.resolve('public');
  const indexHtmlPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(indexHtmlPath)) {
    console.error('dist/index.html does not exist. Run npm run build first.');
    process.exit(1);
  }

  let html = fs.readFileSync(indexHtmlPath, 'utf8');

  // Find all stylesheet links
  html = html.replace(/<link\s+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi, (match, href) => {
    const cleanHref = href.replace(/^\//, '');
    const cssPath = path.join(distDir, cleanHref);
    if (fs.existsSync(cssPath)) {
      const cssContent = fs.readFileSync(cssPath, 'utf8');
      return `<style>\n${cssContent}\n</style>`;
    }
    return match;
  });

  // Find all script tags with src
  html = html.replace(/<script\s+type="module"[^>]*src="([^"]+)"[^>]*><\/script>/gi, (match, src) => {
    const cleanSrc = src.replace(/^\//, '');
    const jsPath = path.join(distDir, cleanSrc);
    if (fs.existsSync(jsPath)) {
      const jsContent = fs.readFileSync(jsPath, 'utf8');
      return `<script type="module">\n${jsContent}\n</script>`;
    }
    return match;
  });

  const outPath1 = path.join(publicDir, 'taipei_metro_offline.html');
  const outPath2 = path.join(publicDir, 'metro.html');
  fs.writeFileSync(outPath1, html, 'utf8');
  fs.writeFileSync(outPath2, html, 'utf8');
  console.log(`Successfully generated standalone offline HTML file: ${outPath1} and ${outPath2} (${(html.length / 1024 / 1024).toFixed(2)} MB)`);
}

buildOfflineHtml();
