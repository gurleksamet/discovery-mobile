import unittest
from research_plan import DISTRICTS,CATEGORIES,TEMPLATES,build_queries
class ResearchPlanTests(unittest.TestCase):
 def test_all_25_districts(self): self.assertEqual((len(DISTRICTS),len(set(DISTRICTS))),(25,25))
 def test_query_depth(self): self.assertGreater(len(build_queries()),1000)
 def test_district_and_service_present(self):
  for row in build_queries()[:100]:
   self.assertIn(row['district'],row['query']);self.assertIn(row['service'],row['query'])
 def test_templates(self): self.assertTrue(all('{district}' in t and '{service}' in t for t in TEMPLATES))
