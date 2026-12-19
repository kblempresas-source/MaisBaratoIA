import os
import unittest
import vault
@unittest.skipUnless(os.name == "nt", "DPAPI Windows only")
class VaultTest(unittest.TestCase):
    def test_roundtrip(self):
        plain = b"fixture-synthetic-token"
        encrypted = vault._transform(plain, True)
        self.assertNotEqual(plain, encrypted)
        self.assertEqual(vault._transform(encrypted, False), plain)
