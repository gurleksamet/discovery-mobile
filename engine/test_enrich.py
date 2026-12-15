import unittest
from enrich import classify
class EnrichTests(unittest.TestCase):
 def test_parent_categories(self):
  self.assertEqual(classify({'status':'verified','evidence':['source'],'bio':'Reformer pilates'}),['Pilates','Spor'])
 def test_unverified(self):
  self.assertEqual(classify({'status':'pending','bio':'Pilates'}),[])
 def test_multiple(self):
  self.assertIn('Güzellik',classify({'status':'verified','evidence':['source'],'hashtags':['#manikür']}))
