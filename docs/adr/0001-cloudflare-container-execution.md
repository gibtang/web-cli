# Run Python CLI scripts in Cloudflare Containers

The product uses a fixed Python Container image and runs each API invocation in a fresh Cloudflare Container microVM. Python Workers use Pyodide and do not provide the ordinary process behavior expected by CLI programs; a fixed Container image supports CPython while avoiding a new image deployment for every uploaded script. The trade-off is Container cost and startup latency, so execution is synchronous with a 30-second wall-time limit and a 256 KiB combined-output cap, enforced by the product.
