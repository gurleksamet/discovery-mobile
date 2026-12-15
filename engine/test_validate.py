import unittest
from validate import merge
class ValidationTest(unittest.TestCase):
    def test_preserve_and_dedup(self):
        old=[['Old','ABC']]
        item=dict(handle='abc',source='https://example.org',kind='organization',name='New')
        self.assertEqual(merge(old,[item],[['abc','https://example.org','Şile','Spor']]),old)
    def test_no_evidence(self):
        with self.assertRaises(ValueError):
            merge([], [dict(handle='abc',source='https://example.org',kind='organization',name='New')],[])
    def test_personal_rejected(self):
        with self.assertRaises(ValueError):
            merge([], [dict(handle='abc',source='https://example.org',kind='person',name='New')],[['abc','https://example.org','Şile','Spor']])
