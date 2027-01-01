"""Host-side settings. CLI overrides take precedence over MAGIC_CLOTH_* and YAML."""

import json
import os
from pathlib import Path
from typing import Literal, Self

import yaml
from pydantic import AnyHttpUrl, BaseModel, Field, field_validator, model_validator

DEFAULT_CONFIG = Path(__file__).resolve().parents[1] / "config" / "service.yaml"


class SlotBinding(BaseModel, extra="forbid", allow_inf_nan=False):
    backend: Literal["mock", "adb"] = "mock"
    serial: str | None = Field(default=None, pattern=r"^\S+$")
    package: str = Field(
        default="com.magiccloth.host", pattern=r"^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$"
    )
    force_stop_on_unmount: bool = True
    timeout_s: float = Field(default=15, gt=0)

    @model_validator(mode="after")
    def require_serial(self) -> Self:
        if self.backend == "adb" and not self.serial:
            raise ValueError("An adb binding requires a serial")
        return self


class ServiceConfig(BaseModel, extra="forbid", allow_inf_nan=False):
    host: str = Field(default="127.0.0.1", min_length=1)
    port: int = Field(default=8795, ge=1, le=65535)
    weaver_url: str | None = "http://127.0.0.1:8790"
    virtual_stage_url: str | None = None
    provider_id: str = Field(default="magic-cloth-local", pattern=r"^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$")
    name: str = Field(default="Magic Cloth Local", min_length=1)
    base_url: str | None = None
    ttl_sec: int = Field(default=30, gt=0)
    heartbeat_interval_s: float = Field(default=10, gt=0)
    default_backend: Literal["mock"] | None = "mock"
    slot_bindings: dict[str, SlotBinding] = Field(default_factory=dict)

    @field_validator("weaver_url", "base_url", "virtual_stage_url")
    @classmethod
    def normalize_url(cls, value: str | None) -> str | None:
        if not value:
            return None
        url = AnyHttpUrl(value)
        if url.username or url.password or url.query is not None or url.fragment is not None:
            raise ValueError("Expected an HTTP(S) base URL without credentials, query or fragment")
        return str(url).rstrip("/")

    @model_validator(mode="after")
    def check_heartbeat(self) -> Self:
        if self.heartbeat_interval_s >= self.ttl_sec / 2:
            raise ValueError("heartbeat_interval_s must be less than ttl_sec / 2")
        return self

    @property
    def advertised_url(self) -> str:
        host = {"0.0.0.0": "127.0.0.1", "::": "::1"}.get(self.host, self.host)
        if ":" in host:
            host = f"[{host}]"
        return self.base_url or f"http://{host}:{self.port}"


def load_config(path: Path = DEFAULT_CONFIG, **overrides) -> ServiceConfig:
    data = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    if data is None:
        data = {}
    if not isinstance(data, dict):
        raise ValueError(f"Expected a YAML mapping in {path}")
    for field in ServiceConfig.model_fields:
        value = os.getenv(f"MAGIC_CLOTH_{field.upper()}")
        if value is None or field in overrides:
            continue
        if field == "slot_bindings":
            value = json.loads(value)
        elif field == "default_backend" and value.lower() == "null":
            value = None
        data[field] = value
    return ServiceConfig.model_validate(data | overrides)
