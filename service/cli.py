"""Run a single provider process with in-memory slot state."""

import argparse
from pathlib import Path

import uvicorn
import yaml

from .app import create_app
from .config import load_config


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m service")
    serve = parser.add_subparsers(required=True).add_parser(
        "serve", help="Start the Magic Cloth Provider", argument_default=argparse.SUPPRESS
    )
    serve.add_argument("--config", dest="path", type=Path, metavar="FILE")
    serve.add_argument("--host")
    serve.add_argument("--port", type=int)
    serve.add_argument("--base-url")
    serve.add_argument("--weaver-url")
    serve.add_argument("--provider-id")
    serve.add_argument("--no-register", action="store_true", help="Disable all Weaver requests")
    args = vars(parser.parse_args(argv))
    register = not args.pop("no_register", False)
    try:
        config = load_config(**args)
        app = create_app(config, register=register)
    except (OSError, ValueError, yaml.YAMLError) as exc:
        parser.error(str(exc))
    uvicorn.run(app, host=config.host, port=config.port, workers=1)
