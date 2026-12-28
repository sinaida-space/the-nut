"""Offline publication and research-format regression tests."""
import csv
import importlib.util
import io
import json
from pathlib import Path
import unittest
from unittest.mock import MagicMock
from urllib.error import HTTPError

from exports import RIGHTS, table, tex
from publication import DOWNLOADS, INDEX, PRODUCTIONS, inventory
from release import ROOT

spec = importlib.util.spec_from_file_location('links', ROOT / 'tools/check-links.py')
links = importlib.util.module_from_spec(spec)
spec.loader.exec_module(links)


class PublicationTests(unittest.TestCase):
    def test_inventory(self):
        names = inventory()
        for path in ('fonts/stahlbaum/OFL.txt', 'LICENSE', 'index.html', '_headers', 'data/productions.json'):
            self.assertIn(path, names)
        for path in ('tools/', 'data/theatres.json', 'data/catalogue-sources.json', 'assets/readme/',
                     'worker.js', 'node_modules/', '.git', 'package', 'test-results/', 'fonts/stahlbaum/source/'):
            self.assertFalse(any(name.startswith(path) for name in names), path)

    def test_downloads(self):
        references = json.loads(Path(INDEX).read_text())
        catalogue = json.loads(Path(PRODUCTIONS).read_text())
        productions = catalogue['productions']
        for field in ('author', 'rights', 'usageInfo', 'catalogues'):
            self.assertEqual(references[field], catalogue[field])
        self.assertTrue(all('/rights' in url for url in catalogue['usageInfo']))
        files = {path: Path(path).read_text() for path in DOWNLOADS - {INDEX, PRODUCTIONS}}
        self.assertEqual(len(files), 8)
        for suffix, lang in (('', 'en'), ('.ru', 'ru')):
            bib = files['data/references' + suffix + '.bib']
            ris = files['data/references' + suffix + '.ris']
            self.assertEqual(bib.count('@misc{'), len(references['references']))
            self.assertEqual(ris.splitlines().count('ER  -'), len(references['references']))
            for r in references['references']:
                for text in (bib, ris):
                    self.assertIn(r[lang]['entry'], text)
                    self.assertIn('nut-' + lang + '-' + r['id'], text)
                self.assertIn(r[lang]['citation'], ris)
            for name, count in (('references', len(references['references'])), ('productions', len(productions))):
                rows = list(csv.DictReader(io.StringIO(files[f'data/{name}{suffix}.csv'])))
                self.assertEqual(len(set(row['id'] for row in rows)), count)
                self.assertEqual(len(rows), count)
                for row in rows:
                    self.assertEqual(row['rights'], RIGHTS)
                    self.assertTrue(row['usageInfo'].endswith('rights' + suffix + '.html'))

    def test_export_escaping(self):
        cells = ['Theatre, "Snow"', 'Ночь', 'A\nB', '=1+2', ' @X']
        self.assertEqual(next(csv.reader(io.StringIO(table([cells])))), [*cells[:3], "'=1+2", "' @X"])
        self.assertEqual(tex('A & B #1'), r'A \& B \#1')

    def test_news_page_head_failure(self):
        url = 'https://example.org/article.html?q=12'
        client = MagicMock()
        success = MagicMock()
        success.__enter__.return_value.status = 200
        client.open.side_effect = [HTTPError(url, 404, 'HEAD unavailable', {}, None), success]
        self.assertEqual(links.probe(client, url), 200)
        self.assertEqual([call.args[0].method for call in client.open.call_args_list], ['HEAD', 'GET'])
        success.__enter__.return_value.read.assert_not_called()

    def test_deferred_link_is_not_failed(self):
        client = MagicMock()
        url = 'https://example.org/article.pdf'
        client.open.side_effect = HTTPError(url, 429, 'rate limited', {}, None)
        self.assertEqual(links.probe(client, url), 429)
        self.assertEqual(client.open.call_count, 1)
