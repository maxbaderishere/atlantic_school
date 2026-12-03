"""Request limit on ``/api/execute``: a student's loop must not flood the server.

TODO:
    - Token bucket per client IP, in process memory (uvicorn runs one process).
    - Rate and burst from Settings (env: EXECUTE_RATE, EXECUTE_BURST).
    - Over the limit -> 429, body CommandResult(ok=False, error=...), header Retry-After.
      The mc module waits Retry-After and repeats the request.
    - Forget buckets idle for a while, so memory does not grow.
"""
