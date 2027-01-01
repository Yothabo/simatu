# Domain layer

The domain layer contains service-marketplace concepts and deterministic business rules that are independent of any participant workspace or UI framework.

- `services/` owns the canonical service taxonomy and service-discovery matching primitives.
- New provider, enquiry, offer, booking, communication and review rules belong in their corresponding domain modules as those capabilities are implemented.
- Domain modules must not import client, provider or admin workspace code.
- Workspaces may import domain contracts; the domain must not import workspace implementations.

The legacy `marketplace/` folder is a compatibility facade only. New imports must use the service-domain path. It must not be used to reintroduce goods, stores, inventory or checkout concepts.
