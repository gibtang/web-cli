import {describe,it,expect} from 'vitest';
import {hash,passwordHash,passwordMatches,encrypt,decrypt,validEmail,validPassword,randomToken} from '../src/security';
describe('credential boundaries',()=>{
 it('uses salted password hashes and rejects mismatches',async()=>{const encoded=await passwordHash('correct horse battery staple');expect(encoded).not.toContain('correct horse');expect(await passwordMatches('correct horse battery staple',encoded)).toBe(true);expect(await passwordMatches('wrong',encoded)).toBe(false);});
 it('hashes tokens instead of storing or returning their plaintext',async()=>{const first=randomToken(),second=randomToken();expect(first).not.toBe(second);expect(first).toMatch(/^[a-f0-9]{64}$/);expect(await hash(first)).not.toBe(first);expect(await hash(first)).toBe(await hash(first));});
 it('encrypts secret values at rest',async()=>{const key='test encryption key test encryption key';const encrypted=await encrypt('東京 🚀',key);expect(encrypted).not.toContain('東京');expect(await decrypt(encrypted,key)).toBe('東京 🚀');});
 it('validates Unicode email addresses and minimum password strength',()=>{expect(validEmail('membre+東京@example.com')).toBe(true);expect(validEmail('broken')).toBe(false);expect(validPassword('correct horse battery staple')).toBe(true);expect(validPassword('short')).toBe(false);});
});
