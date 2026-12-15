import base64
import unittest
import xml.etree.ElementTree as ET
from search_discover import extract

class SearchDiscoverTests(unittest.TestCase):
    def test_extracts_profile_from_bing_redirect(self):
        target='https://www.instagram.com/sample_studio/'
        token='a1'+base64.urlsafe_b64encode(target.encode()).decode().rstrip('=')
        item=ET.fromstring(f'<item><title>Sample Studio</title><link>https://www.bing.com/ck/a?u={token}</link><description>Local studio</description></item>')
        self.assertEqual([x[0] for x in extract(item)],['sample_studio'])

    def test_ignores_non_profile_instagram_paths(self):
        item=ET.fromstring('<item><title>Instagram reel</title><link>https://www.instagram.com/reel/abc/</link><description></description></item>')
        self.assertEqual(extract(item),[])

if __name__=='__main__': unittest.main()
