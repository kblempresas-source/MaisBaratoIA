import os
import unittest
from datetime import datetime, timedelta, timezone
from agent import PREFIX, cycle
from simulator import graphical_transport
NOW = datetime(2026, 12, 16, 13, tzinfo=timezone.utc)
def job():
    return {"id":"00000000-0000-4000-8000-000000000001","lease_token":"00000000-0000-4000-8000-000000000002","lease_until":(NOW+timedelta(seconds=60)).isoformat().replace("+00:00","Z"),"community_slug":"grupo-teste","transport":"simulation","payload":PREFIX+"\nTeste"}
class SimulatorTest(unittest.TestCase):
    def test_exact_preview(self):
        self.assertEqual(graphical_transport(job(), lambda a,b:(a,b), lambda:NOW)["result"],"simulated")
        with self.assertRaises(ValueError):
            graphical_transport(job(), lambda a,b:("outro",b), lambda:NOW)
        with self.assertRaises(ValueError):
            graphical_transport(job(), lambda a,b:(a,b+"!"), lambda:NOW)
    def test_refuses_expired_or_non_simulated(self):
        for change in ({"transport":"whatsapp"},{"community_slug":"https://test.invalid"},{"lease_until":"2026-12-16T12:00:00Z"},{"payload":"Sem aviso"},{"id":"bad"}):
            with self.assertRaises(ValueError):
                graphical_transport({**job(),**change},lambda a,b:self.fail("Não deveria renderizar"),lambda:NOW)
    def test_expiry_during_render(self):
        times=iter((NOW,NOW+timedelta(seconds=61)))
        with self.assertRaises(ValueError):
            graphical_transport(job(),lambda a,b:(a,b),lambda:next(times))
    def test_cycle_with_local_renderer_and_no_finish_on_mismatch(self):
        calls=[]
        def call(base,path,data,token):
            calls.append(path)
            if path.endswith("heartbeat"): return {"transport":"simulation","enabled":True}
            if path.endswith("claim"): return {"job":job()}
            return {"confirmed":True}
        transport=lambda j:graphical_transport(j,lambda a,b:(a,b),lambda:NOW)
        self.assertEqual(cycle("http://localhost","test",call,transport),"confirmed_simulated")
        self.assertEqual(len(calls),3)
        calls.clear()
        with self.assertRaises(ValueError):
            cycle("http://localhost","test",call,lambda j:graphical_transport(j,lambda a,b:("errado",b),lambda:NOW))
        self.assertEqual(len(calls),2)
    @unittest.skipUnless(os.name=="nt","Tk window validation on Windows")
    def test_owned_window(self):
        import tkinter as tk
        from agent_gui import Sandbox
        root=tk.Tk()
        root.withdraw()
        try:
            sandbox=Sandbox(root)
            self.assertEqual(graphical_transport(job(),sandbox.render,lambda:NOW)["result"],"simulated")
        finally:
            root.destroy()
