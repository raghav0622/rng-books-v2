// Puts the PDF reader (pdf.js) and the picture reader (Tesseract) among the app's
// own files, in public/readers. They are several MB, so they are no part of the
// app itself: a device fetches them when a PDF or a picture is first read, and
// core/pwa/sw.js keeps them. Nothing is loaded from another site.
// next.config.js runs this at every start and build.
const fs = require("fs");
const path = require("path");

const modules = path.join(__dirname, "..", "node_modules");
const home = path.join(__dirname, "..", "public", "readers");
const version = (name) => JSON.parse(fs.readFileSync(path.join(modules, name, "package.json"), "utf8")).version;

const folders = {
  pdf: {
    name: `pdf-${version("pdfjs-dist")}`,
    files: {
      "pdf.js": "pdfjs-dist/legacy/build/pdf.min.mjs",
      "pdf.worker.js": "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    },
  },
  text: {
    name: `text-${version("tesseract.js")}`,
    files: {
      "reader.js": "tesseract.js/dist/tesseract.esm.min.js",
      "worker.js": "tesseract.js/dist/worker.min.js",
      "engine.js": "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
      "eng.traineddata.gz": "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    },
  },
};

/** Copies what is not there yet and returns the address of each reader. */
module.exports = function copyReaders() {
  const wanted = Object.values(folders).map((folder) => folder.name);
  if (fs.existsSync(home)) {
    fs.readdirSync(home)
      .filter((name) => !wanted.includes(name))
      .forEach((name) => fs.rmSync(path.join(home, name), { recursive: true, force: true }));
  }
  return Object.fromEntries(
    Object.entries(folders).map(([kind, { name, files }]) => {
      const folder = path.join(home, name);
      fs.mkdirSync(folder, { recursive: true });
      Object.entries(files).forEach(([to, from]) => {
        const source = path.join(modules, from);
        const target = path.join(folder, to);
        if (!fs.existsSync(target) || fs.statSync(target).size !== fs.statSync(source).size) fs.copyFileSync(source, target);
      });
      return [kind, `/readers/${name}`];
    })
  );
};
