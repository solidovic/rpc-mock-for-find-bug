// server.js
const express = require('express');
const app = express();
app.use(express.json({ limit: '1mb' }));

const CHAIN_ID_DEC = 560048;
const CHAIN_ID_HEX = '0x88bb0';

const VAULT_HUB_ADDR = '0x26b92f0fdfeBAf43E5Ea5b5974EeBee95F17Fe08';
const LAZY_ORACLE_ADDR = '0xdF66Fb038CbB7587cC52A397CA88143657f3Ae4A';
const SIG_VAULT_HUB   = '0x6dd6e80b'; // vaultHub()
const SIG_LAZY_ORACLE = '0x2e39045c'; // lazyOracle()

const encodeAddressWord = (addr) =>
  '0x' + addr.replace(/^0x/, '').toLowerCase().padStart(64, '0');

const mapRequests = (batch, handler) => batch.map((item, i) => handler(item, i));


// "no-fallback": detectNetwork проходит, а на eth_call ->
// для vaultHub()/lazyOracle() — валидные ответы,
// для всех прочих — "0x" (чтобы поймать CALL_EXCEPTION на декодировании)
app.post('/mock-rpc/no-fallback', (req, res) => {
  const body = Array.isArray(req.body) ? req.body : [req.body];

  const replies = mapRequests(body, (reqItem) => {
    const id = reqItem.id ?? 1;

    if (reqItem.method === 'eth_chainId') {
      return { jsonrpc: '2.0', id, result: CHAIN_ID_HEX };
    }
    if (reqItem.method === 'net_version') {
      return { jsonrpc: '2.0', id, result: String(CHAIN_ID_DEC) };
    }
    if (reqItem.method === 'eth_call') {
      const data = String(reqItem?.params?.[0]?.data || '').toLowerCase();

      if (data.startsWith(SIG_VAULT_HUB)) {
        console.log('SIG_VAULT_HUB');
        return {
          jsonrpc: '2.0',
          id,
          result: encodeAddressWord(VAULT_HUB_ADDR),
        };
      }
      if (data.startsWith(SIG_LAZY_ORACLE)) {
        console.log('SIG_LAZY_ORACLE');
        return {
          jsonrpc: '2.0',
          id,
          result: encodeAddressWord(LAZY_ORACLE_ADDR),
        };
      }

      console.log('result 0x');
      // ключевое место — "успех", но пустой результат для всех прочих селекторов:
      // ethers попробует декодировать и бросит CALL_EXCEPTION
      return { jsonrpc: '2.0', id, result: '0x' };
    }

    // дефолт
    return { jsonrpc: '2.0', id, result: null };
  });

  res.set('Content-Type', 'application/json; charset=utf-8');
  res.status(200).json(replies);
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`Mock up:
  POST http://localhost:${PORT}/mock-rpc/no-fallback`);
});