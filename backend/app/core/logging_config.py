import logging

# Suppress noisy third-party logs (like httpx making requests)
logging.getLogger("httpx").setLevel(logging.WARNING)

logging.basicConfig(
    level=logging.INFO,
    # Minimalist format: 18:54:25 | INFO | Search started
    format="%(asctime)s | %(levelname)s | %(message)s",
    datefmt="%H:%M:%S",
)

logger = logging.getLogger(__name__)
