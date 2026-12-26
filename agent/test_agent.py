import unittest
from agent import base_url, simulate, cycle, PREFIX
class AgentTest(unittest.TestCase):
    def test_origin(self):
        self.assertEqual(base_url("http://localhost:8787/"), "http://localhost:8787")
        for x in ["http://example.com","https://x.test/path","https://u:p@x.test"]:
            with self.assertRaises(ValueError):
                base_url(x)
    def test_transport(self):
        with self.assertRaises(ValueError):
            simulate({"transport":"whatsapp","payload":"oi"})
        self.assertEqual(simulate({"transport":"simulation","payload":PREFIX,"id":"a","lease_token":"b"})["result"],"simulated")
    def test_cycle(self):
        calls=[]
        def call(base,path,data,token):
            calls.append(path)
            if path.endswith("heartbeat"):
                return {"transport":"simulation","enabled":True}
            if path.endswith("claim"):
                return {"job":{"transport":"simulation","payload":PREFIX,"id":"a","lease_token":"b"}}
            return {"confirmed":True}
        self.assertEqual(cycle("http://localhost","test",call),"confirmed_simulated")
        self.assertEqual(len(calls),3)
    def test_paused(self):
        self.assertEqual(cycle("http://localhost","test",lambda *a:{"transport":"simulation","enabled":False}),"paused")
if __name__=="__main__":
    unittest.main()
