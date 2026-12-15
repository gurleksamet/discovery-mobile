import unittest
from research_plan import CATEGORIES,INTENTS
class ResearchPlanTest(unittest.TestCase):
    def test_all_required_categories(self):
        self.assertEqual(set(CATEGORIES),{'Güzellik','Spor','Sanat','Müzik','Dans','Kahve','Eğitim','Moda','Etkinlik'})
    def test_subcategory_depth(self):
        self.assertGreaterEqual(len(CATEGORIES['Güzellik']),7)
        self.assertIn('reformer pilates',CATEGORIES['Spor'])
        self.assertIn('seramik atölyesi',CATEGORIES['Sanat'])
        self.assertGreaterEqual(len(INTENTS),4)
