import unittest
from coverage import report
class CoverageTest(unittest.TestCase):
    def test_missing_first(self):
        result=report([['a','https://example.org','Kadıköy','Spor']],['Kadıköy','Şile'])
        self.assertEqual(result[0]['district'],'Şile')
        self.assertEqual(result[0]['candidates'],0)
