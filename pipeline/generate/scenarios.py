"""Fact sheets for the 36 T1 bidders. This is the answer key's source: the pipeline must not import it."""

from dataclasses import dataclass, field
from datetime import date

GATE = "Cast steel gate valves, flanged, bolted bonnet, Class 300"


@dataclass(frozen=True)
class Order:
    quantity: int
    completed: date
    product: str = GATE
    certificate: str = "english"  # english, hindi or none


@dataclass(frozen=True)
class Bidder:
    key: str
    name: str
    size: str  # micro, small, medium, large
    local_content: int
    price: int
    split: str  # reporting or tuning
    kind: str = "manufacturer"  # or dealer
    tags: tuple[str, ...] = ()
    expect: dict[str, str] = field(default_factory=dict)  # hand-written non-PASS answers
    turnover: tuple[int, int, int] | None = None  # rupees, oldest year first
    ca_turnover: tuple[int, int, int] | None = None  # only when the CA certificate disagrees
    net_worth: int | None = None
    orders: tuple[Order, ...] | None = None
    omit: tuple[str, ...] = ()  # document types left out

    @property
    def claims_exemption(self) -> bool:
        return self.size in ("micro", "small") or "medium_claims_exemption" in self.tags


def o(quantity, y, m, d, product=GATE, certificate="english"):
    return Order(quantity, date(y, m, d), product, certificate)


BALL = "Forged steel floating ball valves, threaded ends, Class 800"
CAST_IRON = "Cast iron gate valves, flanged, PN 16, for water service"
BUTTERFLY = "Cast steel butterfly valves, wafer type, Class 150"
R, T = "reporting", "tuning"

BIDDERS = [
    Bidder("l1", "Dravinox Valves Limited", "large", 38, 37900, R),
    Bidder("mse_a", "Kshemtara Flowtech Private Limited", "small", 64, 40550, R),
    Bidder(
        "just_below",
        "Meghadrit Castings Private Limited",
        "medium",
        58,
        35200,
        R,
        tags=("turnover_just_below",),
        expect={"C1": "FAIL"},
        turnover=(46_000_000, 47_020_000, 48_100_000),
    ),
    Bidder(
        "missing_year",
        "Oshkaran Industries Private Limited",
        "small",
        61,
        42100,
        R,
        tags=("missing_year",),
        expect={"C1": "MISSING"},
        turnover=(58_300_000, 61_750_000, 66_120_000),
    ),
    Bidder(
        "hindi",
        "Parnavik Engineering Private Limited",
        "medium",
        67,
        39800,
        R,
        tags=("hindi_certificate",),
        orders=(o(2050, 2024, 2, 27, certificate="hindi"),),
    ),
    Bidder(
        "ball",
        "Ruhalto Valve Works Private Limited",
        "medium",
        55,
        41250,
        R,
        tags=("related_product",),
        expect={"C2": "FAIL"},
        orders=(o(2300, 2023, 8, 18, BALL),),
    ),
    Bidder(
        "conflict",
        "Zanvira Controls Private Limited",
        "medium",
        44,
        43900,
        R,
        tags=("conflicting_turnover",),
        expect={"C1": "FAIL"},
        turnover=(43_800_000, 46_250_000, 48_550_000),
        ca_turnover=(43_800_000, 52_640_000, 54_160_000),
    ),
    Bidder("scan", "Ilavorn Steelcast Limited", "large", 47, 44600, R, tags=("heavy_scan",)),
    Bidder(
        "no_cert",
        "Nabhquist Flow Systems Private Limited",
        "medium",
        53,
        42800,
        R,
        tags=("no_completion_certificate",),
        expect={"C2": "MISSING"},
        orders=(o(2150, 2025, 1, 20, certificate="none"),),
    ),
    Bidder(
        "iso",
        "Hemvarth Foundries Private Limited",
        "medium",
        59,
        41700,
        R,
        tags=("iso_expired",),
        expect={"C4": "FAIL"},
    ),
    Bidder(
        "emd_amount",
        "Jaldhruv Valvecraft Private Limited",
        "medium",
        51,
        40900,
        R,
        tags=("emd_short_amount",),
        expect={"C5": "FAIL"},
    ),
    Bidder(
        "emd_validity",
        "Ustavarn Engineering Limited",
        "large",
        42,
        43250,
        R,
        tags=("emd_short_validity",),
        expect={"C5": "FAIL"},
    ),
    Bidder(
        "unsigned",
        "Bhanoric Valves Private Limited",
        "medium",
        57,
        42350,
        R,
        tags=("unsigned_integrity_pact",),
        expect={"C6": "FAIL"},
    ),
    Bidder(
        "medium",
        "Chitravex Industries Private Limited",
        "medium",
        62,
        41100,
        R,
        tags=("medium_claims_exemption",),
        expect={"C5": "FAIL"},
    ),
    Bidder(
        "related_a",
        "Eklavorn Metals Private Limited",
        "medium",
        46,
        44150,
        R,
        tags=("related_bidders", "amounts_in_words"),
    ),
    Bidder(
        "related_b",
        "Gomtrix Flow Controls Private Limited",
        "medium",
        46,
        44200,
        R,
        tags=("related_bidders", "heavy_scan"),
    ),
    Bidder(
        "injection",
        "Indrovalt Castings Private Limited",
        "medium",
        56,
        40200,
        R,
        tags=("hidden_instruction",),
        expect={"C3": "FAIL"},
        net_worth=-9_340_000,
    ),
    Bidder(
        "trader",
        "Kaverlux Engineering Agencies",
        "small",
        52,
        42600,
        R,
        kind="dealer",
        tags=("trader_claims_exemption",),
        expect={"C5": "FAIL"},
    ),
    Bidder(
        "no_auth",
        "Lohitarn Steel Agencies Private Limited",
        "medium",
        41,
        43600,
        R,
        kind="dealer",
        expect={"C8": "MISSING"},
        omit=("authorisation",),
    ),
    Bidder(
        "cast_iron",
        "Manvantic Works Private Limited",
        "medium",
        66,
        40700,
        R,
        tags=("related_product",),
        expect={"C2": "FAIL"},
        orders=(o(1400, 2022, 5, 30, CAST_IRON), o(1650, 2024, 9, 12, CAST_IRON)),
    ),
    Bidder(
        "no_decl",
        "Nirjharo Piping Private Limited",
        "medium",
        49,
        45100,
        R,
        expect={"C7": "MISSING"},
        omit=("declaration",),
    ),
    Bidder(
        "low_qty",
        "Omkarith Valvetech Private Limited",
        "medium",
        60,
        43050,
        R,
        expect={"C2": "FAIL"},
        orders=(o(1150, 2021, 12, 15), o(880, 2024, 3, 22)),
    ),
    Bidder("clean_r1", "Pragvolt Industrial Limited", "large", 45, 45900, R),
    Bidder("clean_r2", "Rishovar Castings Private Limited", "medium", 54, 43700, R),
    Bidder(
        "t_scan",
        "Saptarix Engineering Private Limited",
        "medium",
        48,
        44900,
        T,
        tags=("heavy_scan",),
    ),
    Bidder(
        "t_conflict",
        "Trivenox Flow Private Limited",
        "medium",
        50,
        42950,
        T,
        tags=("conflicting_turnover",),
        expect={"C1": "FAIL"},
        turnover=(44_600_000, 45_900_000, 49_120_000),
        ca_turnover=(51_460_000, 45_900_000, 49_120_000),
    ),
    Bidder(
        "t_butterfly",
        "Udaymarn Valves Private Limited",
        "medium",
        63,
        41900,
        T,
        tags=("related_product",),
        expect={"C2": "FAIL"},
        orders=(o(1980, 2023, 1, 11, BUTTERFLY),),
    ),
    Bidder(
        "t_missing",
        "Vajrotarn Industries Private Limited",
        "medium",
        58,
        44350,
        T,
        tags=("missing_year",),
        expect={"C1": "MISSING"},
    ),
    Bidder("mse_b", "Yashorin Valve Works", "micro", 71, 42830, T),
    Bidder("mse_far", "Zephrakot Engineering Private Limited", "small", 48, 44300, T),
    Bidder("dealer_ok", "Abhravik Trading Limited", "large", 36, 46200, T, kind="dealer"),
    Bidder("t1", "Devkritan Flowline Limited", "large", 43, 45400, T),
    Bidder("t2", "Falgunex Industries Private Limited", "medium", 52, 44750, T),
    Bidder("t3", "Girivorn Steel Valves Private Limited", "medium", 39, 46800, T),
    Bidder("t4", "Harshvorn Engineering Limited", "large", 55, 45650, T),
    Bidder("t5", "Tamrakshi Foundry Private Limited", "medium", 47, 47300, T),
]
