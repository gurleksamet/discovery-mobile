import unittest, json, hashlib, pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
class CatalogTest(unittest.TestCase):
    def test_manifest(self):
        m=json.loads((ROOT/'catalog/manifest.json').read_text())
        seen=set()
        for s in m['shards']:
            b=(ROOT/'catalog'/s['path']).read_bytes()
            self.assertEqual(hashlib.sha256(b).hexdigest(),s['sha256'])
            rows=json.loads(b)
            self.assertEqual(len(rows),s['count'])
            for name,handle in rows:
                self.assertNotIn(handle.lower(),seen)
                seen.add(handle.lower())
        self.assertEqual(len(seen),m['total'])
        original=json.loads((ROOT/'profiles.json').read_text())
        self.assertEqual(seen,{x[1].lower() for x in original})
