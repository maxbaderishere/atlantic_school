"""Parts of the application, one package per area: each owns its router, services, tables and schemas.

A module reaches another through its services, protocols and dependencies, not through its
repositories or tables. ``main.py`` creates the services and includes the routers.
"""
