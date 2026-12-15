"""Synthetic benchmark; never writes production data."""
import hashlib,json,time,unittest
class ScaleTest(unittest.TestCase):
    def test_scale(self):
        for n in (10000,100000,500000):
            start=time.perf_counter()
            rows=[['Synthetic '+str(i),'synthetic_'+str(i)] for i in range(n)]
            seen=set(); total=0; largest=0
            for i in range(0,n,500):
                data=json.dumps(rows[i:i+500],separators=(',',':')).encode()
                digest=hashlib.sha256(data).hexdigest()
                self.assertEqual(len(digest),64)
                largest=max(largest,len(data))
                for _,h in json.loads(data):
                    self.assertNotIn(h,seen);seen.add(h);total+=1
            self.assertEqual(total,n)
            print(n,'records;',round(time.perf_counter()-start,3),'seconds; max shard bytes',largest)
if __name__=='__main__': unittest.main()
