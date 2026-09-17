# P01.3 — Pre-opening hardware and network feasibility

17 September 2026. **Planning complete; actual inspection and compatibility tests deferred.** Applies under AGENTS.md Section 1.5. This is not a purchase recommendation or certification of unspecified equipment.

## Development envelope and unresolved site facts

| Component | Planning basis | Final evidence needed | Questionnaire / owner |
| --- | --- | --- | --- |
| Host | User-selected Windows 11; one local server owns SQLite | Actual model/OS build/browser, permissions, CPU/RAM/storage health/free space | Q16; owner + developer |
| Capacity | SRS proposal: 4 cores/equivalent, 8 GB RAM, SSD, 20 GB free; not measured client specs | Representative workload and capacity results, not just minimum specification | Q14/Q16; developer |
| Workload | Adjustable 10–12 four-seat tables; synthetic target of 4 sessions including KDS, 50 open orders, 100,000 order lines | Actual expected volume/device count and agreed workload | Q14/Q21; owner |
| Counter screen | Primary POS target 1366×768; responsive design-system breakpoints | Actual browser scaling, resolution, keyboard/touch and overflow check | Q16/Q18; developer + staff |
| Counter/kitchen printers | Not selected/purchased; 80 mm English thermal output proposed by SRS | Exact models, interfaces, drivers, encoding, reliable status capabilities | Q17; supplier + developer |
| KDS | Browser-based; synthetic desktop/tablet previews | Device dimensions, connectivity, mounting and sound-enablement test | Q05/Q18; owner + developer |
| Drawer | Optional, not selected | Printer/drawer electrical/interface compatibility and safe command test if selected | Q17; supplier |
| LAN | Private restaurant network with guest isolation | Router coverage, topology, stable addressing, firewall scope and HTTPS device trust | Q19; owner/network maintainer |
| Power | Host battery does not power router or printers | Power availability, host sleep/lid settings and peripheral continuity procedure | Q20; owner |
| Backup | Local consistent snapshot plus separately located verified copy | Destination, permissions, capacity, disconnect/reconnect and restore evidence | Q37/Q38; owner + developer |

## Development interfaces, without assumed equipment

- Define printer-role configuration separately from connection adapters. Start with labelled simulated output, including definite failure, possible-send timeout and unknown physical outcome. Add the selected adapter only after testing its real interface.
- Keep document rendering separate from transport; English printer-supported fonts and black-on-white layout follow design-system thermal guidance, not browser font assumptions.
- Use configurable data/backup paths and validate destinations. A temporary test folder proves algorithm behaviour, not physically separate disaster recovery.
- Keep localhost binding until authenticated private-LAN deployment is implemented. Do not edit firewall, certificates, power settings or client equipment during this planning phase.
- Design outbound Sanity access independently from local restaurant workflows. Never use public port forwarding to make integration easier.

## Expected failure behaviour to verify later

| Failure | Expected behaviour |
| --- | --- |
| Internet only | Local orders, bills, kitchen and reports continue; sync remains visibly pending |
| LAN/Wi-Fi | Main laptop local interface continues where possible; remote browsers show disconnected and cannot claim accepted writes |
| Server/laptop | Dependent devices stop accepting authoritative operations; approved manual fallback applies |
| Printer | Saved transaction persists; definite failure versus uncertain transmission remains distinct |
| Backup destination | Local/external success timestamps stay distinct; pending copies and stale external recovery are visible |
| Power/sleep | Affected services/devices are identified; no whole-system availability claim based only on host battery |

## Actual-device verification checklist — currently not run

1. Record machine/device identifiers and configuration privately; verify installation permissions, runtime/browser support and disk health.
2. Print TEST KOT, amendment, draft/final/duplicate bill with long names, quantities, modifiers, exact totals and cut commands. Verify supported English/INR characters and legibility.
3. Disconnect printers; simulate timeout after possible send; confirm controlled duplicate reprint and no duplicate food/sale.
4. Test stable hostname/IP, approved LAN device access, guest denial, HTTPS trust and certificate maintenance ownership.
5. Test service restart, normal boot/sign-in, process crash, lid/sleep/update policies and peripheral loss of power.
6. Execute agreed workload and measure latency on actual/equivalent hardware; retain machine/dataset/operation-count evidence.
7. Create/verify/copy/restore backup, disconnect external destination and reconcile queues/sequences after restoration.
8. Repeat critical client-site flows with the developer laptop disconnected; record UAT expected/actual results.

Use the acceptance evidence template in [delivery responsibilities](delivery-responsibilities.md). Missing equipment does not block generic development, but actual-device acceptance remains outstanding for P15/P19/P21. No hardware has been bought, configured or tested by P01.3.

Design references: `design-system/README.md`, `docs/rms-ui-handoff.md` global layout, interaction and printing guidance. No user-facing change; no new screenshots or visual acceptance claimed. Related requirements: ENV-01–10, NFR-01–06, PRN-01–07, BKP, AT-01/13/18/19/20. Questions remain in [client-questionnaire.md](client-questionnaire.md).
