# 2. Publish the catalogue separately from checkout

I chose a small static build with a shared terminal for missing pages and product details. The catalogue can run without payment credentials or a database. I use local storage for basket and bin quantities. There is no cross-device sync, stock reservation or payment handling. The build copies only the public assets. I use jsdom to test interactions, Stryker to test the basket validator and Prettier to keep the extracted source readable.

I ruled out GitHub Pages for a store because of its [commercial use restrictions](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). A GoDaddy builder embed would place the desktop inside another page and lose control of error routing. I prepared [Netlify hosting](https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/) with GoDaddy DNS. No hosting plan is purchased or assumed. I need an authenticated account and approval for DNS changes.

I saw four apex A records at 185.199.108.153, 185.199.109.153, 185.199.110.153 and 185.199.111.153. The www CNAME was tenkottv.github.io. I will recheck these before changing anything. Restoring them would restore the previous routing, which returned a 404 and a certificate mismatch at inspection. I will preserve MX, TXT, verification and nameserver records.

I use browser error reporting and a visible warning for unavailable storage. I do not log basket contents. The static host should report failed requests and certificate status. No analytics or external monitoring runs in the page.
