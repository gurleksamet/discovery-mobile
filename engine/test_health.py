import unittest,tempfile,pathlib,json,hashlib
from health import check
class HealthTest(unittest.TestCase):
    def test_corruption(self):
        with tempfile.TemporaryDirectory() as d:
            root=pathlib.Path(d);(root/'shards').mkdir()
            b=b'[["Example","example"]]'
            h=hashlib.sha256(b).hexdigest()
            p=root/'shards'/f'{h}.json';p.write_bytes(b)
            m={'schema':1,'total':1,'shards':[{'path':f'shards/{h}.json','sha256':h,'count':1}]}
            (root/'manifest.json').write_text(json.dumps(m))
            self.assertEqual(check(root),1)
            p.write_bytes(b'[]')
            with self.assertRaises(ValueError):check(root)
            p.write_bytes(b)
            m['total']=2
            (root/'manifest.json').write_text(json.dumps(m))
            with self.assertRaises(ValueError):check(root)
