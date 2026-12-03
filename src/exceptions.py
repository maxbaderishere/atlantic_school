class AppError(Exception):
    def __init__(self, detail: str) -> None:
        self.detail = detail


class RconError(AppError):
    pass

class RconConnectionError(RconError):
    pass

class RconAuthError(RconError):
    pass