import unittest
from frontier import expand, expand_institutions
class FrontierTest(unittest.TestCase):
    def test_scope(self):
        self.assertEqual(expand('https://example.org/', ['/kurslar','/kurslar#top','https://other.org/kurslar','/kurslar.pdf','/kurslar?q=1','/private']),['https://example.org/kurslar'])
    def test_budget(self):
        self.assertEqual(len(expand('https://example.org/', ['/kurs/'+str(i) for i in range(100)],limit=10)),10)
    def test_relevant_public_institution_domains(self):
        links=['https://www.example.edu.tr/','https://club.example.org.tr/','https://partner.example.com.tr/kurs-merkezleri','https://random.example.com.tr/','https://instagram.com/example/','http://unsafe.example.org.tr/']
        self.assertEqual(expand_institutions('https://city.bel.tr/',links),[
            'https://club.example.org.tr/','https://partner.example.com.tr/','https://www.example.edu.tr/'
        ])
    def test_no_social_or_arbitrary_domain_expansion(self):
        links=['https://instagram.com/example/','https://facebook.com/example/','https://random.example.com/']
        self.assertEqual(expand_institutions('https://city.bel.tr/',links),[])
