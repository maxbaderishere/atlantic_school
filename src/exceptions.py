class AppError(Exception):
    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


class RconError(AppError):
    pass

class RconConnectionError(RconError):
    pass

class RconAuthError(RconError):
    pass


class CommandRejectedError(AppError):
    """The server received the command but did not carry it out."""

    def __init__(self, detail: str, output: str) -> None:
        super().__init__(detail)
        self.output = output
