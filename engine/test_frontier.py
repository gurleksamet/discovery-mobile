import unittest
from frontier import expand
class FrontierTest(unittest.TestCase):
    def test_scope(self):
        self.assertEqual(expand('https://example.org/', ['/kurslar','/kurslar#top','https://other.org/kurslar','/kurslar.pdf','/kurslar?q=1','/private']),['https://example.org/kurslar'])
    def test_budget(self):
        self.assertEqual(len(expand('https://example.org/', ['/kurs/'+str(i) for i in range(100)],limit=10)),10)
