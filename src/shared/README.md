# Shared infrastructure

Place code here only when it is independent of the client Moodboard, provider/service workflows and Admin business rules and visual identity.

Examples include generic formatting primitives, transport abstractions, platform-level logging, error helpers and reusable accessibility utilities. A component is not shared solely because multiple systems use it.

Do not put provider-specific business rules, Moodboard presentation, Admin controls, booking rules, service discovery logic, client profiling, payment collection, or system-specific styling here.

Shared infrastructure must not import private subsystem modules. Keep domain logic in the owning system and expose only approved public contracts.
