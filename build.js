// Vercel build: makes real URLs (/packages, /coverage, /bill, /contact) from index.html for search engines.
const fs = require('fs');
const src = fs.readFileSync('index.html', 'utf8');
const site = 'https://zakernet.com/';
const pages = {
  packages: ['ইন্টারনেট প্যাকেজ ও দাম | Zaker Net', 'জাকের নেটের হোম ওয়াইফাই প্যাকেজ: ১০–১০০ Mbps, মাসে ৫২৫ টাকা থেকে। ফতুল্লা ও সিদ্ধিরগঞ্জ।'],
  coverage: ['কভারেজ এরিয়া | Zaker Net', 'ফতুল্লা ও সিদ্ধিরগঞ্জে আপনার গ্রাম বা এলাকায় জাকের নেটের সংযোগ আছে কি না যাচাই করুন।'],
  bill: ['বিল পে ও ক্লায়েন্ট লগইন | Zaker Net', 'জাকের নেটের ক্লায়েন্ট পোর্টালে লগইন করে ইন্টারনেট বিল দেখুন ও পরিশোধ করুন। বিকাশ ও নগদ।'],
  contact: ['যোগাযোগ ও নতুন সংযোগ | Zaker Net', 'জাকের নেটের নতুন সংযোগের আবেদন করুন। ২৪/৭ হটলাইন 01999910214, ফতুল্লা, নারায়ণগঞ্জ।'],
};
// the whole <div class="sec"> holding the package cards
function packageBlock() {
  const start = src.lastIndexOf('<div class="sec">', src.indexOf('data-en="Home packages"'));
  const tag = /<div\b|<\/div>/g;
  tag.lastIndex = start;
  let depth = 0, m;
  while ((m = tag.exec(src))) {
    depth += m[0] === '</div>' ? -1 : 1;
    if (!depth) return src.slice(start, tag.lastIndex);
  }
  throw new Error('package block not found');
}
for (const [name, [title, desc]] of Object.entries(pages)) {
  const url = site + name;
  let s = src
    .replace(/<title>.*?<\/title>/, () => `<title>${title}</title>`)
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g, (_, a) => a + desc)
    .replace(/(<meta property="og:title" content=")[^"]*/, (_, a) => a + title)
    .replace(/(<link rel="canonical" href="|<meta property="og:url" content=")[^"]*/g, (_, a) => a + url)
    .replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, a, json, b) => {
      const d = JSON.parse(json);
      d['@graph'] = d['@graph'].filter(x => x['@type'] !== 'FAQPage');
      return a + JSON.stringify(d) + b;
    });
  if (name === 'packages') {
    s = s.replace('</main>', () => `<section data-page="packages" class="w" hidden>${packageBlock()}</section>\n</main>`);
  }
  s = s.replace(/<h1\b([\s\S]*?)<\/h1>/, '<h2$1</h2>'); // one h1 per page
  // show this page's section even before scripts run, with its heading as h1
  s = s.replace('<section data-page="home">', '<section data-page="home" hidden>')
    .replace(new RegExp(`(<section data-page="${name}"[^>]*) hidden>([\\s\\S]*?)</section>`), (_, open, body) =>
      `${open}>${body.replace(/<h2\b/, '<h1').replace('</h2>', '</h1>')}</section>`);
  fs.writeFileSync(name + '.html', s);
}
