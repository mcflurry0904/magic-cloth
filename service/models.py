"""Magic Cloth Provider v1 wire types."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, JsonValue, model_validator

Identifier = Annotated[str, Field(pattern=r"^[A-Za-z0-9_][A-Za-z0-9_-]*$")]
BackendName = Literal["mock", "adb"]
JsonSchema = dict[str, JsonValue]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Skill(Contract):
    skill: Identifier
    label: str = Field(min_length=1)
    parameters: JsonSchema


class Cloth(Contract):
    cloth_id: Identifier
    label: str = Field(min_length=1)
    routes: list[Identifier] = Field(min_length=1)
    default_route: Identifier
    params_schema: JsonSchema = Field(
        default_factory=lambda: {"type": "object", "properties": {}, "additionalProperties": False}
    )
    skills: list[Skill] = Field(default_factory=list)
    internal: bool = False

    @model_validator(mode="after")
    def validate_metadata(self) -> "Cloth":
        if self.default_route not in self.routes:
            raise ValueError(f"{self.cloth_id}: default_route must be in routes")
        if len(set(self.routes)) != len(self.routes):
            raise ValueError(f"{self.cloth_id}: duplicate route")
        if len({s.skill for s in self.skills}) != len(self.skills):
            raise ValueError(f"{self.cloth_id}: duplicate skill")
        return self


class ProviderRegistration(Contract):
    provider_id: str
    name: str
    base_url: str
    ttl_sec: int = Field(gt=0)
    slot_bindings: list[str]
    cloths: list[Cloth]


class Health(Contract):
    status: Literal["ok"] = "ok"
    provider_id: str
    cloth_count: int
    weaver_url: str | None
    weaver_registered: bool
    last_heartbeat_ms: int | None


class MountRequest(Contract):
    cloth_id: str
    route: str | None = None
    seed: int = 42
    params: dict[str, str] = Field(default_factory=dict)


class MountedClothState(Contract):
    mounted: Literal[True] = True
    slot_id: str
    cloth_id: str
    route: str
    seed: int
    params: dict[str, str]
    deep_link: str
    backend: BackendName
    mounted_at_ms: int


class UnmountResponse(Contract):
    mounted: Literal[False] = False
    slot_id: str


class IdleSlot(UnmountResponse):
    backend: BackendName
