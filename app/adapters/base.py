from typing import Any, Protocol, runtime_checkable
@runtime_checkable
class Adapter(Protocol):
    def predict(self, inputs: Any) -> Any: ...
