"""Read the host manifest and validate it against the installed cloth sources."""

from pathlib import Path

import yaml
from jsonschema import Draft202012Validator, SchemaError
from pydantic import Field
from referencing import Registry

from .models import Cloth, Contract, MountRequest

CATALOG_PATH = Path(__file__).with_name("catalog.yaml")
CLOTHS_DIR = CATALOG_PATH.parents[1] / "app" / "src" / "cloths"
# HostShell consumes these keys case-insensitively before forwarding custom params.
RESERVED_KEYS = {"seed", "route", "page", "chrome", "popup"}


class Manifest(Contract):
    cloths: list[Cloth] = Field(min_length=1)


def load_catalog(path: Path = CATALOG_PATH, cloths_dir: Path = CLOTHS_DIR) -> dict[str, Cloth]:
    manifest = Manifest.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))
    catalog = {}
    for cloth in manifest.cloths:
        if cloth.cloth_id in catalog:
            raise ValueError(f"Duplicate cloth_id: {cloth.cloth_id}")
        if not (cloths_dir / cloth.cloth_id).is_dir():
            raise ValueError(f"Missing cloth directory: {cloths_dir / cloth.cloth_id}")
        try:
            Draft202012Validator.check_schema(cloth.params_schema)
            for skill in cloth.skills:
                Draft202012Validator.check_schema(skill.parameters)
        except SchemaError as exc:
            raise ValueError(f"{cloth.cloth_id}: invalid JSON Schema: {exc.message}") from exc
        catalog[cloth.cloth_id] = cloth
    return catalog


def resolve_route(cloth: Cloth, request: MountRequest) -> str:
    route = cloth.default_route if request.route is None else request.route
    if route not in cloth.routes:
        raise ValueError(f"Invalid route for {cloth.cloth_id}: {route!r}")
    for key in request.params:
        if not key or key.lower() in RESERVED_KEYS:
            raise ValueError(f"Invalid Deep Link parameter: {key!r}")
    # An empty registry prevents schema references from fetching remote resources.
    validator = Draft202012Validator(cloth.params_schema, registry=Registry())
    error = next(validator.iter_errors(request.params), None)
    if error:
        raise ValueError(f"Invalid params for {cloth.cloth_id}: {error.message}")
    return route
