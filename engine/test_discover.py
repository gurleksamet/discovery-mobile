import unittest
from discover import handle
class DiscoveryTest(unittest.TestCase):
    def test_handles(self):
        self.assertEqual(handle('https://www.instagram.com/Example.Org/'),'example.org')
        for url in ['https://evil.example/test','https://instagram.com/p/abc','https://instagram.com/explore/','https://instagram.com/accounts/']:
            self.assertIsNone(handle(url))
