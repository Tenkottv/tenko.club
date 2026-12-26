# 2. Publish the catalogue separately from checkout

I chose a small static build with a shared terminal for missing pages and product details. The catalogue can run without payment credentials or a database. I use local storage for basket and bin quantities. There is no cross-device sync, stock reservation or payment handling. The build copies only the public assets. I use jsdom to test interactions, Stryker to test the basket validator and Prettier to keep the extracted source readable.

I use GitHub Pages to display the design collection while sales are closed. It has no pricing, order submission, payment, reservation or purchasing links. I will move the store to an appropriate commercial host before taking orders under [GitHub’s hosting restrictions](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). I chose the existing GitHub deployment over opening a second hosting account. A builder embed would limit error routing and full-screen controls.

I kept the existing GoDaddy apex records and www alias. The [Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) uploads only the tested output and grants deployment permissions solely to the main branch deployment job. I check certificate issuance before requiring HTTPS. I can roll back by reverting the change on main through review.

I use browser error reporting and a visible warning for unavailable storage. I do not log basket contents. The static host should report failed requests and certificate status. No analytics or external monitoring runs in the page.
