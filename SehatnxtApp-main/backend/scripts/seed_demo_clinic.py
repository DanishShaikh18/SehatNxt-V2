"""Alias for seed_dev_data — same demo clinic + users (used by run_all_panels.ps1)."""

import asyncio

from seed_dev_data import seed

if __name__ == "__main__":
    asyncio.run(seed())
