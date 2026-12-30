import type { MoodboardItem } from './KineticMoodboard';

export const DISCOVERY_MARKETS: MoodboardItem[] = [
  {
    "id": "beauty-grooming",
    "image": "https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=900&q=85",
    "alt": "Beauty & Grooming",
    "category": "Beauty & Grooming",
    "title": "Personal grooming, beauty treatments and wellness services."
  },
  {
    "id": "home-property",
    "image": "https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=900&q=85",
    "alt": "Home & Property",
    "category": "Home & Property",
    "title": "Repairs, maintenance, property care and home improvement services."
  },
  {
    "id": "technology-digital",
    "image": "https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&q=85",
    "alt": "Technology & Digital",
    "category": "Technology & Digital",
    "title": "Technology, software, web, IT and digital expertise."
  },
  {
    "id": "african-traditional",
    "image": "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=900&q=85",
    "alt": "African & Traditional",
    "category": "African & Traditional",
    "title": "Commissioned traditional making, cultural craft and heritage services."
  },
  {
    "id": "fashion-textile-services",
    "image": "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85",
    "alt": "Fashion & Textile Services",
    "category": "Fashion & Textile Services",
    "title": "Commissioned tailoring, garment construction, alterations and textile work."
  },
  {
    "id": "automotive",
    "image": "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85",
    "alt": "Automotive",
    "category": "Automotive",
    "title": "Vehicle maintenance, repair, recovery and detailing services."
  },
  {
    "id": "events-entertainment",
    "image": "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85",
    "alt": "Events & Entertainment",
    "category": "Events & Entertainment",
    "title": "Planning, coordination, technical and performance services."
  },
  {
    "id": "food-catering",
    "image": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=85",
    "alt": "Food & Catering",
    "category": "Food & Catering",
    "title": "Prepared food and event catering as provider-delivered services."
  },
  {
    "id": "education-skills",
    "image": "https://images.unsplash.com/photo-1529390079861-591de354faf5?auto=format&fit=crop&w=900&q=85",
    "alt": "Education & Skills",
    "category": "Education & Skills",
    "title": "Tutoring, lessons, coaching, training and mentorship."
  },
  {
    "id": "health-wellness",
    "image": "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=85",
    "alt": "Health & Wellness",
    "category": "Health & Wellness",
    "title": "Wellness and regulated health services subject to eligibility checks."
  },
  {
    "id": "professional-business",
    "image": "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=85",
    "alt": "Professional & Business",
    "category": "Professional & Business",
    "title": "Professional, financial, legal and operational business services."
  },
  {
    "id": "transport-moving",
    "image": "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=900&q=85",
    "alt": "Transport & Moving",
    "category": "Transport & Moving",
    "title": "Passenger transport, delivery, moving and relocation services."
  },
  {
    "id": "kids-family",
    "image": "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85",
    "alt": "Kids & Family",
    "category": "Kids & Family",
    "title": "Childcare, family assistance and non-clinical support services."
  },
  {
    "id": "pets-animal-care",
    "image": "https://images.unsplash.com/photo-1551717743-49959800b1f6?auto=format&fit=crop&w=900&q=85",
    "alt": "Pets & Animal Care",
    "category": "Pets & Animal Care",
    "title": "Animal care, grooming, training and veterinary services where licensed."
  },
  {
    "id": "creative-media",
    "image": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=85",
    "alt": "Creative & Media",
    "category": "Creative & Media",
    "title": "Creative production, design, photography, media and writing services."
  },
  {
    "id": "cleaning-hygiene",
    "image": "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85",
    "alt": "Cleaning & Hygiene",
    "category": "Cleaning & Hygiene",
    "title": "Residential, commercial, specialist cleaning and hygiene services."
  },
  {
    "id": "agriculture-outdoor",
    "image": "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85",
    "alt": "Agriculture & Outdoor",
    "category": "Agriculture & Outdoor",
    "title": "Gardening, landscaping, farm and outdoor maintenance services."
  },
  {
    "id": "lifestyle-personal-assistance",
    "image": "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
    "alt": "Lifestyle & Personal Assistance",
    "category": "Lifestyle & Personal Assistance",
    "title": "Personal assistance, household support and concierge services."
  }
];

export type DiscoverySubcategory = { id: string; title: string; image: string; imageJxl?: string; alt: string; description: string; terms: string[] };

export const DISCOVERY_SUBCATEGORIES: Record<string, DiscoverySubcategory[]> = {
  "beauty-grooming": [
    {
      "id": "hair-styling-and-treatment",
      "title": "Hair Styling And Treatment",
      "image": "https://images.unsplash.com/photo-1522335789203-8c0f9f9d?auto=format&fit=crop&w=900&q=85",
      "alt": "Hair Styling And Treatment",
      "description": "Hair Styling And Treatment services from independent providers.",
      "terms": [
        "hair styling and treatment",
        "hair styling and treatment"
      ]
    },
    {
      "id": "barbering",
      "title": "Barbering",
      "image": "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=900&q=85",
      "alt": "Barbering",
      "description": "Barbering services from independent providers.",
      "terms": [
        "barbering",
        "barbering"
      ]
    },
    {
      "id": "braiding-and-protective-styles",
      "title": "Braiding And Protective Styles",
      "image": "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=85",
      "alt": "Braiding And Protective Styles",
      "description": "Braiding And Protective Styles services from independent providers.",
      "terms": [
        "braiding and protective styles",
        "braiding and protective styles"
      ]
    },
    {
      "id": "nails-and-nail-art",
      "title": "Nails And Nail Art",
      "image": "https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?auto=format&fit=crop&w=900&q=85",
      "alt": "Nails And Nail Art",
      "description": "Nails And Nail Art services from independent providers.",
      "terms": [
        "nails and nail art",
        "nails and nail art"
      ]
    },
    {
      "id": "makeup",
      "title": "Makeup",
      "image": "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
      "alt": "Makeup",
      "description": "Makeup services from independent providers.",
      "terms": [
        "makeup",
        "makeup"
      ]
    },
    {
      "id": "skincare-treatments",
      "title": "Skincare Treatments",
      "image": "https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85",
      "alt": "Skincare Treatments",
      "description": "Skincare Treatments services from independent providers.",
      "terms": [
        "skincare treatments",
        "skincare treatments"
      ]
    },
    {
      "id": "lashes-and-brows",
      "title": "Lashes And Brows",
      "image": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
      "alt": "Lashes And Brows",
      "description": "Lashes And Brows services from independent providers.",
      "terms": [
        "lashes and brows",
        "lashes and brows"
      ]
    },
    {
      "id": "waxing-and-grooming",
      "title": "Waxing And Grooming",
      "image": "https://images.unsplash.com/photo-1529139574466-a303027c1d8?auto=format&fit=crop&w=900&q=85",
      "alt": "Waxing And Grooming",
      "description": "Waxing And Grooming services from independent providers.",
      "terms": [
        "waxing and grooming",
        "waxing and grooming"
      ]
    },
    {
      "id": "massage-and-beauty-therapy",
      "title": "Massage And Beauty Therapy",
      "image": "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=900&q=85",
      "alt": "Massage And Beauty Therapy",
      "description": "Massage And Beauty Therapy services from independent providers.",
      "terms": [
        "massage and beauty therapy",
        "massage and beauty therapy"
      ]
    }
  ],
  "home-property": [
    {
      "id": "plumbing",
      "title": "Plumbing",
      "image": "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=85",
      "alt": "Plumbing",
      "description": "Plumbing services from independent providers.",
      "terms": [
        "plumbing",
        "plumbing"
      ]
    },
    {
      "id": "electrical",
      "title": "Electrical",
      "image": "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=85",
      "alt": "Electrical",
      "description": "Electrical services from independent providers.",
      "terms": [
        "electrical",
        "electrical"
      ]
    },
    {
      "id": "handyman-callouts",
      "title": "Handyman Callouts",
      "image": "https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?auto=format&fit=crop&w=900&q=85",
      "alt": "Handyman Callouts",
      "description": "Handyman Callouts services from independent providers.",
      "terms": [
        "handyman callouts",
        "handyman callouts"
      ]
    },
    {
      "id": "carpentry-and-joinery",
      "title": "Carpentry And Joinery",
      "image": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=85",
      "alt": "Carpentry And Joinery",
      "description": "Carpentry And Joinery services from independent providers.",
      "terms": [
        "carpentry and joinery",
        "carpentry and joinery"
      ]
    },
    {
      "id": "painting",
      "title": "Painting",
      "image": "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=85",
      "alt": "Painting",
      "description": "Painting services from independent providers.",
      "terms": [
        "painting",
        "painting"
      ]
    },
    {
      "id": "roofing-and-waterproofing",
      "title": "Roofing And Waterproofing",
      "image": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=900&q=85",
      "alt": "Roofing And Waterproofing",
      "description": "Roofing And Waterproofing services from independent providers.",
      "terms": [
        "roofing and waterproofing",
        "roofing and waterproofing"
      ]
    },
    {
      "id": "appliance-repair",
      "title": "Appliance Repair",
      "image": "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=900&q=85",
      "alt": "Appliance Repair",
      "description": "Appliance Repair services from independent providers.",
      "terms": [
        "appliance repair",
        "appliance repair"
      ]
    },
    {
      "id": "furniture-assembly",
      "title": "Furniture Assembly",
      "image": "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=900&q=85",
      "alt": "Furniture Assembly",
      "description": "Furniture Assembly services from independent providers.",
      "terms": [
        "furniture assembly",
        "furniture assembly"
      ]
    },
    {
      "id": "interior-design",
      "title": "Interior Design",
      "image": "https://images.unsplash.com/photo-1545239351-1141bd82e8a6?auto=format&fit=crop&w=900&q=85",
      "alt": "Interior Design",
      "description": "Interior Design services from independent providers.",
      "terms": [
        "interior design",
        "interior design"
      ]
    },
    {
      "id": "property-maintenance",
      "title": "Property Maintenance",
      "image": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=85",
      "alt": "Property Maintenance",
      "description": "Property Maintenance services from independent providers.",
      "terms": [
        "property maintenance",
        "property maintenance"
      ]
    },
    {
      "id": "pest-control",
      "title": "Pest Control",
      "image": "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
      "alt": "Pest Control",
      "description": "Pest Control services from independent providers.",
      "terms": [
        "pest control",
        "pest control"
      ]
    }
  ],
  "technology-digital": [
    {
      "id": "website-design",
      "title": "Website Design",
      "image": "https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=85",
      "alt": "Website Design",
      "description": "Website Design services from independent providers.",
      "terms": [
        "website design",
        "website design"
      ]
    },
    {
      "id": "web-development",
      "title": "Web Development",
      "image": "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=85",
      "alt": "Web Development",
      "description": "Web Development services from independent providers.",
      "terms": [
        "web development",
        "web development"
      ]
    },
    {
      "id": "software-and-app-development",
      "title": "Software And App Development",
      "image": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=85",
      "alt": "Software And App Development",
      "description": "Software And App Development services from independent providers.",
      "terms": [
        "software and app development",
        "software and app development"
      ]
    },
    {
      "id": "it-support",
      "title": "It Support",
      "image": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=85",
      "alt": "It Support",
      "description": "It Support services from independent providers.",
      "terms": [
        "it support",
        "it support"
      ]
    },
    {
      "id": "computer-and-phone-repair",
      "title": "Computer And Phone Repair",
      "image": "https://images.unsplash.com/photo-1529139574466-a303027c1d8?auto=format&fit=crop&w=900&q=85",
      "alt": "Computer And Phone Repair",
      "description": "Computer And Phone Repair services from independent providers.",
      "terms": [
        "computer and phone repair",
        "computer and phone repair"
      ]
    },
    {
      "id": "networking-and-wi-fi",
      "title": "Networking And Wi Fi",
      "image": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
      "alt": "Networking And Wi Fi",
      "description": "Networking And Wi Fi services from independent providers.",
      "terms": [
        "networking and wi fi",
        "networking and wi fi"
      ]
    },
    {
      "id": "cybersecurity",
      "title": "Cybersecurity",
      "image": "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
      "alt": "Cybersecurity",
      "description": "Cybersecurity services from independent providers.",
      "terms": [
        "cybersecurity",
        "cybersecurity"
      ]
    },
    {
      "id": "cloud-and-hosting-support",
      "title": "Cloud And Hosting Support",
      "image": "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=900&q=85",
      "alt": "Cloud And Hosting Support",
      "description": "Cloud And Hosting Support services from independent providers.",
      "terms": [
        "cloud and hosting support",
        "cloud and hosting support"
      ]
    },
    {
      "id": "data-and-automation",
      "title": "Data And Automation",
      "image": "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
      "alt": "Data And Automation",
      "description": "Data And Automation services from independent providers.",
      "terms": [
        "data and automation",
        "data and automation"
      ]
    },
    {
      "id": "digital-setup-and-training",
      "title": "Digital Setup And Training",
      "image": "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=900&q=85",
      "alt": "Digital Setup And Training",
      "description": "Digital Setup And Training services from independent providers.",
      "terms": [
        "digital setup and training",
        "digital setup and training"
      ]
    }
  ],
  "african-traditional": [
    {
      "id": "traditional-tailoring",
      "title": "Traditional Tailoring",
      "image": "https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=900&q=85",
      "alt": "Traditional Tailoring",
      "description": "Traditional Tailoring services from independent providers.",
      "terms": [
        "traditional tailoring",
        "traditional tailoring"
      ]
    },
    {
      "id": "traditional-wear-design-and-made-to-measure-manufacturing",
      "title": "Traditional Wear Design And Made To Measure Manufacturing",
      "image": "https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=900&q=85",
      "alt": "Traditional Wear Design And Made To Measure Manufacturing",
      "description": "Traditional Wear Design And Made To Measure Manufacturing services from independent providers.",
      "terms": [
        "traditional wear design and made to measure manufacturing",
        "traditional wear design and made to measure manufacturing"
      ]
    },
    {
      "id": "beadwork",
      "title": "Beadwork",
      "image": "https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&q=85",
      "alt": "Beadwork",
      "description": "Beadwork services from independent providers.",
      "terms": [
        "beadwork",
        "beadwork"
      ]
    },
    {
      "id": "cultural-attire-styling",
      "title": "Cultural Attire Styling",
      "image": "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=900&q=85",
      "alt": "Cultural Attire Styling",
      "description": "Cultural Attire Styling services from independent providers.",
      "terms": [
        "cultural attire styling",
        "cultural attire styling"
      ]
    },
    {
      "id": "traditional-craft-commissions",
      "title": "Traditional Craft Commissions",
      "image": "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85",
      "alt": "Traditional Craft Commissions",
      "description": "Traditional Craft Commissions services from independent providers.",
      "terms": [
        "traditional craft commissions",
        "traditional craft commissions"
      ]
    },
    {
      "id": "ceremonial-preparation",
      "title": "Ceremonial Preparation",
      "image": "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85",
      "alt": "Ceremonial Preparation",
      "description": "Ceremonial Preparation services from independent providers.",
      "terms": [
        "ceremonial preparation",
        "ceremonial preparation"
      ]
    },
    {
      "id": "cultural-event-services",
      "title": "Cultural Event Services",
      "image": "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85",
      "alt": "Cultural Event Services",
      "description": "Cultural Event Services services from independent providers.",
      "terms": [
        "cultural event services",
        "cultural event services"
      ]
    },
    {
      "id": "heritage-and-cultural-consulting",
      "title": "Heritage And Cultural Consulting",
      "image": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=85",
      "alt": "Heritage And Cultural Consulting",
      "description": "Heritage And Cultural Consulting services from independent providers.",
      "terms": [
        "heritage and cultural consulting",
        "heritage and cultural consulting"
      ]
    },
    {
      "id": "african-textile-craft",
      "title": "African Textile Craft",
      "image": "https://images.unsplash.com/photo-1529390079861-591de354faf5?auto=format&fit=crop&w=900&q=85",
      "alt": "African Textile Craft",
      "description": "African Textile Craft services from independent providers.",
      "terms": [
        "african textile craft",
        "african textile craft"
      ]
    }
  ],
  "fashion-textile-services": [
    {
      "id": "clothing-alterations",
      "title": "Clothing Alterations",
      "image": "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=85",
      "alt": "Clothing Alterations",
      "description": "Clothing Alterations services from independent providers.",
      "terms": [
        "clothing alterations",
        "clothing alterations"
      ]
    },
    {
      "id": "bespoke-tailoring",
      "title": "Bespoke Tailoring",
      "image": "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=85",
      "alt": "Bespoke Tailoring",
      "description": "Bespoke Tailoring services from independent providers.",
      "terms": [
        "bespoke tailoring",
        "bespoke tailoring"
      ]
    },
    {
      "id": "garment-construction",
      "title": "Garment Construction",
      "image": "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=900&q=85",
      "alt": "Garment Construction",
      "description": "Garment Construction services from independent providers.",
      "terms": [
        "garment construction",
        "garment construction"
      ]
    },
    {
      "id": "pattern-making",
      "title": "Pattern Making",
      "image": "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85",
      "alt": "Pattern Making",
      "description": "Pattern Making services from independent providers.",
      "terms": [
        "pattern making",
        "pattern making"
      ]
    },
    {
      "id": "sewing-services",
      "title": "Sewing Services",
      "image": "https://images.unsplash.com/photo-1551717743-49959800b1f6?auto=format&fit=crop&w=900&q=85",
      "alt": "Sewing Services",
      "description": "Sewing Services services from independent providers.",
      "terms": [
        "sewing services",
        "sewing services"
      ]
    },
    {
      "id": "embroidery",
      "title": "Embroidery",
      "image": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=85",
      "alt": "Embroidery",
      "description": "Embroidery services from independent providers.",
      "terms": [
        "embroidery",
        "embroidery"
      ]
    },
    {
      "id": "textile-repair",
      "title": "Textile Repair",
      "image": "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85",
      "alt": "Textile Repair",
      "description": "Textile Repair services from independent providers.",
      "terms": [
        "textile repair",
        "textile repair"
      ]
    },
    {
      "id": "fashion-design",
      "title": "Fashion Design",
      "image": "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85",
      "alt": "Fashion Design",
      "description": "Fashion Design services from independent providers.",
      "terms": [
        "fashion design",
        "fashion design"
      ]
    },
    {
      "id": "wardrobe-styling",
      "title": "Wardrobe Styling",
      "image": "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
      "alt": "Wardrobe Styling",
      "description": "Wardrobe Styling services from independent providers.",
      "terms": [
        "wardrobe styling",
        "wardrobe styling"
      ]
    },
    {
      "id": "costume-design",
      "title": "Costume Design",
      "image": "https://images.unsplash.com/photo-1522335789203-8c0f9f9d?auto=format&fit=crop&w=900&q=85",
      "alt": "Costume Design",
      "description": "Costume Design services from independent providers.",
      "terms": [
        "costume design",
        "costume design"
      ]
    },
    {
      "id": "garment-fitting",
      "title": "Garment Fitting",
      "image": "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=900&q=85",
      "alt": "Garment Fitting",
      "description": "Garment Fitting services from independent providers.",
      "terms": [
        "garment fitting",
        "garment fitting"
      ]
    }
  ],
  "automotive": [
    {
      "id": "mechanical-repairs",
      "title": "Mechanical Repairs",
      "image": "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=85",
      "alt": "Mechanical Repairs",
      "description": "Mechanical Repairs services from independent providers.",
      "terms": [
        "mechanical repairs",
        "mechanical repairs"
      ]
    },
    {
      "id": "vehicle-diagnostics",
      "title": "Vehicle Diagnostics",
      "image": "https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?auto=format&fit=crop&w=900&q=85",
      "alt": "Vehicle Diagnostics",
      "description": "Vehicle Diagnostics services from independent providers.",
      "terms": [
        "vehicle diagnostics",
        "vehicle diagnostics"
      ]
    },
    {
      "id": "auto-electrical",
      "title": "Auto Electrical",
      "image": "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
      "alt": "Auto Electrical",
      "description": "Auto Electrical services from independent providers.",
      "terms": [
        "auto electrical",
        "auto electrical"
      ]
    },
    {
      "id": "tyre-and-wheel-services",
      "title": "Tyre And Wheel Services",
      "image": "https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85",
      "alt": "Tyre And Wheel Services",
      "description": "Tyre And Wheel Services services from independent providers.",
      "terms": [
        "tyre and wheel services",
        "tyre and wheel services"
      ]
    },
    {
      "id": "mobile-detailing",
      "title": "Mobile Detailing",
      "image": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
      "alt": "Mobile Detailing",
      "description": "Mobile Detailing services from independent providers.",
      "terms": [
        "mobile detailing",
        "mobile detailing"
      ]
    },
    {
      "id": "car-washing",
      "title": "Car Washing",
      "image": "https://images.unsplash.com/photo-1529139574466-a303027c1d8?auto=format&fit=crop&w=900&q=85",
      "alt": "Car Washing",
      "description": "Car Washing services from independent providers.",
      "terms": [
        "car washing",
        "car washing"
      ]
    },
    {
      "id": "vehicle-inspections",
      "title": "Vehicle Inspections",
      "image": "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=900&q=85",
      "alt": "Vehicle Inspections",
      "description": "Vehicle Inspections services from independent providers.",
      "terms": [
        "vehicle inspections",
        "vehicle inspections"
      ]
    },
    {
      "id": "roadside-assistance",
      "title": "Roadside Assistance",
      "image": "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=85",
      "alt": "Roadside Assistance",
      "description": "Roadside Assistance services from independent providers.",
      "terms": [
        "roadside assistance",
        "roadside assistance"
      ]
    },
    {
      "id": "towing",
      "title": "Towing",
      "image": "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=85",
      "alt": "Towing",
      "description": "Towing services from independent providers.",
      "terms": [
        "towing",
        "towing"
      ]
    },
    {
      "id": "vehicle-customisation",
      "title": "Vehicle Customisation",
      "image": "https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?auto=format&fit=crop&w=900&q=85",
      "alt": "Vehicle Customisation",
      "description": "Vehicle Customisation services from independent providers.",
      "terms": [
        "vehicle customisation",
        "vehicle customisation"
      ]
    }
  ],
  "events-entertainment": [
    {
      "id": "event-planning",
      "title": "Event Planning",
      "image": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=85",
      "alt": "Event Planning",
      "description": "Event Planning services from independent providers.",
      "terms": [
        "event planning",
        "event planning"
      ]
    },
    {
      "id": "coordination",
      "title": "Coordination",
      "image": "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=85",
      "alt": "Coordination",
      "description": "Coordination services from independent providers.",
      "terms": [
        "coordination",
        "coordination"
      ]
    },
    {
      "id": "dj-services",
      "title": "Dj Services",
      "image": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=900&q=85",
      "alt": "Dj Services",
      "description": "Dj Services services from independent providers.",
      "terms": [
        "dj services",
        "dj services"
      ]
    },
    {
      "id": "mc-and-hosting",
      "title": "Mc And Hosting",
      "image": "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=900&q=85",
      "alt": "Mc And Hosting",
      "description": "Mc And Hosting services from independent providers.",
      "terms": [
        "mc and hosting",
        "mc and hosting"
      ]
    },
    {
      "id": "sound-and-lighting",
      "title": "Sound And Lighting",
      "image": "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=900&q=85",
      "alt": "Sound And Lighting",
      "description": "Sound And Lighting services from independent providers.",
      "terms": [
        "sound and lighting",
        "sound and lighting"
      ]
    },
    {
      "id": "event-setup",
      "title": "Event Setup",
      "image": "https://images.unsplash.com/photo-1545239351-1141bd82e8a6?auto=format&fit=crop&w=900&q=85",
      "alt": "Event Setup",
      "description": "Event Setup services from independent providers.",
      "terms": [
        "event setup",
        "event setup"
      ]
    },
    {
      "id": "decor-and-styling",
      "title": "Decor And Styling",
      "image": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=85",
      "alt": "Decor And Styling",
      "description": "Decor And Styling services from independent providers.",
      "terms": [
        "decor and styling",
        "decor and styling"
      ]
    },
    {
      "id": "venue-coordination",
      "title": "Venue Coordination",
      "image": "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
      "alt": "Venue Coordination",
      "description": "Venue Coordination services from independent providers.",
      "terms": [
        "venue coordination",
        "venue coordination"
      ]
    },
    {
      "id": "performers",
      "title": "Performers",
      "image": "https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=85",
      "alt": "Performers",
      "description": "Performers services from independent providers.",
      "terms": [
        "performers",
        "performers"
      ]
    },
    {
      "id": "event-equipment-operation",
      "title": "Event Equipment Operation",
      "image": "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=85",
      "alt": "Event Equipment Operation",
      "description": "Event Equipment Operation services from independent providers.",
      "terms": [
        "event equipment operation",
        "event equipment operation"
      ]
    }
  ],
  "food-catering": [
    {
      "id": "event-catering",
      "title": "Event Catering",
      "image": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=85",
      "alt": "Event Catering",
      "description": "Event Catering services from independent providers.",
      "terms": [
        "event catering",
        "event catering"
      ]
    },
    {
      "id": "private-chef",
      "title": "Private Chef",
      "image": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=85",
      "alt": "Private Chef",
      "description": "Private Chef services from independent providers.",
      "terms": [
        "private chef",
        "private chef"
      ]
    },
    {
      "id": "meal-preparation",
      "title": "Meal Preparation",
      "image": "https://images.unsplash.com/photo-1529139574466-a303027c1d8?auto=format&fit=crop&w=900&q=85",
      "alt": "Meal Preparation",
      "description": "Meal Preparation services from independent providers.",
      "terms": [
        "meal preparation",
        "meal preparation"
      ]
    },
    {
      "id": "baking-for-events",
      "title": "Baking For Events",
      "image": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
      "alt": "Baking For Events",
      "description": "Baking For Events services from independent providers.",
      "terms": [
        "baking for events",
        "baking for events"
      ]
    },
    {
      "id": "mobile-food-service",
      "title": "Mobile Food Service",
      "image": "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
      "alt": "Mobile Food Service",
      "description": "Mobile Food Service services from independent providers.",
      "terms": [
        "mobile food service",
        "mobile food service"
      ]
    },
    {
      "id": "barista-service",
      "title": "Barista Service",
      "image": "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=900&q=85",
      "alt": "Barista Service",
      "description": "Barista Service services from independent providers.",
      "terms": [
        "barista service",
        "barista service"
      ]
    },
    {
      "id": "food-preparation-classes",
      "title": "Food Preparation Classes",
      "image": "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
      "alt": "Food Preparation Classes",
      "description": "Food Preparation Classes services from independent providers.",
      "terms": [
        "food preparation classes",
        "food preparation classes"
      ]
    },
    {
      "id": "kitchen-staffing",
      "title": "Kitchen Staffing",
      "image": "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=900&q=85",
      "alt": "Kitchen Staffing",
      "description": "Kitchen Staffing services from independent providers.",
      "terms": [
        "kitchen staffing",
        "kitchen staffing"
      ]
    }
  ],
  "education-skills": [
    {
      "id": "academic-tutoring",
      "title": "Academic Tutoring",
      "image": "https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=900&q=85",
      "alt": "Academic Tutoring",
      "description": "Academic Tutoring services from independent providers.",
      "terms": [
        "academic tutoring",
        "academic tutoring"
      ]
    },
    {
      "id": "exam-preparation",
      "title": "Exam Preparation",
      "image": "https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=900&q=85",
      "alt": "Exam Preparation",
      "description": "Exam Preparation services from independent providers.",
      "terms": [
        "exam preparation",
        "exam preparation"
      ]
    },
    {
      "id": "language-lessons",
      "title": "Language Lessons",
      "image": "https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&q=85",
      "alt": "Language Lessons",
      "description": "Language Lessons services from independent providers.",
      "terms": [
        "language lessons",
        "language lessons"
      ]
    },
    {
      "id": "music-lessons",
      "title": "Music Lessons",
      "image": "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=900&q=85",
      "alt": "Music Lessons",
      "description": "Music Lessons services from independent providers.",
      "terms": [
        "music lessons",
        "music lessons"
      ]
    },
    {
      "id": "coding-and-digital-literacy",
      "title": "Coding And Digital Literacy",
      "image": "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85",
      "alt": "Coding And Digital Literacy",
      "description": "Coding And Digital Literacy services from independent providers.",
      "terms": [
        "coding and digital literacy",
        "coding and digital literacy"
      ]
    },
    {
      "id": "vocational-training",
      "title": "Vocational Training",
      "image": "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85",
      "alt": "Vocational Training",
      "description": "Vocational Training services from independent providers.",
      "terms": [
        "vocational training",
        "vocational training"
      ]
    },
    {
      "id": "professional-coaching",
      "title": "Professional Coaching",
      "image": "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85",
      "alt": "Professional Coaching",
      "description": "Professional Coaching services from independent providers.",
      "terms": [
        "professional coaching",
        "professional coaching"
      ]
    },
    {
      "id": "skills-workshops",
      "title": "Skills Workshops",
      "image": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=85",
      "alt": "Skills Workshops",
      "description": "Skills Workshops services from independent providers.",
      "terms": [
        "skills workshops",
        "skills workshops"
      ]
    },
    {
      "id": "mentorship",
      "title": "Mentorship",
      "image": "https://images.unsplash.com/photo-1529390079861-591de354faf5?auto=format&fit=crop&w=900&q=85",
      "alt": "Mentorship",
      "description": "Mentorship services from independent providers.",
      "terms": [
        "mentorship",
        "mentorship"
      ]
    }
  ],
  "health-wellness": [
    {
      "id": "licensed-clinical-services",
      "title": "Licensed Clinical Services",
      "image": "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=85",
      "alt": "Licensed Clinical Services",
      "description": "Licensed Clinical Services services from independent providers.",
      "terms": [
        "licensed clinical services",
        "licensed clinical services"
      ]
    },
    {
      "id": "physiotherapy",
      "title": "Physiotherapy",
      "image": "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=85",
      "alt": "Physiotherapy",
      "description": "Physiotherapy services from independent providers.",
      "terms": [
        "physiotherapy",
        "physiotherapy"
      ]
    },
    {
      "id": "counselling-and-therapy",
      "title": "Counselling And Therapy",
      "image": "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=900&q=85",
      "alt": "Counselling And Therapy",
      "description": "Counselling And Therapy services from independent providers.",
      "terms": [
        "counselling and therapy",
        "counselling and therapy"
      ]
    },
    {
      "id": "occupational-therapy",
      "title": "Occupational Therapy",
      "image": "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85",
      "alt": "Occupational Therapy",
      "description": "Occupational Therapy services from independent providers.",
      "terms": [
        "occupational therapy",
        "occupational therapy"
      ]
    },
    {
      "id": "personal-training",
      "title": "Personal Training",
      "image": "https://images.unsplash.com/photo-1551717743-49959800b1f6?auto=format&fit=crop&w=900&q=85",
      "alt": "Personal Training",
      "description": "Personal Training services from independent providers.",
      "terms": [
        "personal training",
        "personal training"
      ]
    },
    {
      "id": "fitness-coaching",
      "title": "Fitness Coaching",
      "image": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=85",
      "alt": "Fitness Coaching",
      "description": "Fitness Coaching services from independent providers.",
      "terms": [
        "fitness coaching",
        "fitness coaching"
      ]
    },
    {
      "id": "wellness-consultations",
      "title": "Wellness Consultations",
      "image": "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85",
      "alt": "Wellness Consultations",
      "description": "Wellness Consultations services from independent providers.",
      "terms": [
        "wellness consultations",
        "wellness consultations"
      ]
    },
    {
      "id": "nutrition-services",
      "title": "Nutrition Services",
      "image": "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85",
      "alt": "Nutrition Services",
      "description": "Nutrition Services services from independent providers.",
      "terms": [
        "nutrition services",
        "nutrition services"
      ]
    },
    {
      "id": "massage-therapy",
      "title": "Massage Therapy",
      "image": "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
      "alt": "Massage Therapy",
      "description": "Massage Therapy services from independent providers.",
      "terms": [
        "massage therapy",
        "massage therapy"
      ]
    }
  ],
  "professional-business": [
    {
      "id": "accounting",
      "title": "Accounting",
      "image": "https://images.unsplash.com/photo-1522335789203-8c0f9f9d?auto=format&fit=crop&w=900&q=85",
      "alt": "Accounting",
      "description": "Accounting services from independent providers.",
      "terms": [
        "accounting",
        "accounting"
      ]
    },
    {
      "id": "bookkeeping",
      "title": "Bookkeeping",
      "image": "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=900&q=85",
      "alt": "Bookkeeping",
      "description": "Bookkeeping services from independent providers.",
      "terms": [
        "bookkeeping",
        "bookkeeping"
      ]
    },
    {
      "id": "tax-preparation",
      "title": "Tax Preparation",
      "image": "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=85",
      "alt": "Tax Preparation",
      "description": "Tax Preparation services from independent providers.",
      "terms": [
        "tax preparation",
        "tax preparation"
      ]
    },
    {
      "id": "legal-consultation",
      "title": "Legal Consultation",
      "image": "https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?auto=format&fit=crop&w=900&q=85",
      "alt": "Legal Consultation",
      "description": "Legal Consultation services from independent providers.",
      "terms": [
        "legal consultation",
        "legal consultation"
      ]
    },
    {
      "id": "business-registration-support",
      "title": "Business Registration Support",
      "image": "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
      "alt": "Business Registration Support",
      "description": "Business Registration Support services from independent providers.",
      "terms": [
        "business registration support",
        "business registration support"
      ]
    },
    {
      "id": "hr-services",
      "title": "Hr Services",
      "image": "https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85",
      "alt": "Hr Services",
      "description": "Hr Services services from independent providers.",
      "terms": [
        "hr services",
        "hr services"
      ]
    },
    {
      "id": "recruitment",
      "title": "Recruitment",
      "image": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
      "alt": "Recruitment",
      "description": "Recruitment services from independent providers.",
      "terms": [
        "recruitment",
        "recruitment"
      ]
    },
    {
      "id": "business-consulting",
      "title": "Business Consulting",
      "image": "https://images.unsplash.com/photo-1529139574466-a303027c1d8?auto=format&fit=crop&w=900&q=85",
      "alt": "Business Consulting",
      "description": "Business Consulting services from independent providers.",
      "terms": [
        "business consulting",
        "business consulting"
      ]
    },
    {
      "id": "admin-support",
      "title": "Admin Support",
      "image": "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=900&q=85",
      "alt": "Admin Support",
      "description": "Admin Support services from independent providers.",
      "terms": [
        "admin support",
        "admin support"
      ]
    },
    {
      "id": "compliance-services",
      "title": "Compliance Services",
      "image": "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=85",
      "alt": "Compliance Services",
      "description": "Compliance Services services from independent providers.",
      "terms": [
        "compliance services",
        "compliance services"
      ]
    }
  ],
  "transport-moving": [
    {
      "id": "local-transport",
      "title": "Local Transport",
      "image": "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=85",
      "alt": "Local Transport",
      "description": "Local Transport services from independent providers.",
      "terms": [
        "local transport",
        "local transport"
      ]
    },
    {
      "id": "private-driver",
      "title": "Private Driver",
      "image": "https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?auto=format&fit=crop&w=900&q=85",
      "alt": "Private Driver",
      "description": "Private Driver services from independent providers.",
      "terms": [
        "private driver",
        "private driver"
      ]
    },
    {
      "id": "airport-transfer",
      "title": "Airport Transfer",
      "image": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=85",
      "alt": "Airport Transfer",
      "description": "Airport Transfer services from independent providers.",
      "terms": [
        "airport transfer",
        "airport transfer"
      ]
    },
    {
      "id": "moving-services",
      "title": "Moving Services",
      "image": "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=85",
      "alt": "Moving Services",
      "description": "Moving Services services from independent providers.",
      "terms": [
        "moving services",
        "moving services"
      ]
    },
    {
      "id": "furniture-removal",
      "title": "Furniture Removal",
      "image": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=900&q=85",
      "alt": "Furniture Removal",
      "description": "Furniture Removal services from independent providers.",
      "terms": [
        "furniture removal",
        "furniture removal"
      ]
    },
    {
      "id": "courier-services",
      "title": "Courier Services",
      "image": "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=900&q=85",
      "alt": "Courier Services",
      "description": "Courier Services services from independent providers.",
      "terms": [
        "courier services",
        "courier services"
      ]
    },
    {
      "id": "delivery-services",
      "title": "Delivery Services",
      "image": "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=900&q=85",
      "alt": "Delivery Services",
      "description": "Delivery Services services from independent providers.",
      "terms": [
        "delivery services",
        "delivery services"
      ]
    },
    {
      "id": "vehicle-with-driver-hire",
      "title": "Vehicle With Driver Hire",
      "image": "https://images.unsplash.com/photo-1545239351-1141bd82e8a6?auto=format&fit=crop&w=900&q=85",
      "alt": "Vehicle With Driver Hire",
      "description": "Vehicle With Driver Hire services from independent providers.",
      "terms": [
        "vehicle with driver hire",
        "vehicle with driver hire"
      ]
    },
    {
      "id": "packing-and-relocation-assistance",
      "title": "Packing And Relocation Assistance",
      "image": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=85",
      "alt": "Packing And Relocation Assistance",
      "description": "Packing And Relocation Assistance services from independent providers.",
      "terms": [
        "packing and relocation assistance",
        "packing and relocation assistance"
      ]
    }
  ],
  "kids-family": [
    {
      "id": "babysitting",
      "title": "Babysitting",
      "image": "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
      "alt": "Babysitting",
      "description": "Babysitting services from independent providers.",
      "terms": [
        "babysitting",
        "babysitting"
      ]
    },
    {
      "id": "nanny-services",
      "title": "Nanny Services",
      "image": "https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=85",
      "alt": "Nanny Services",
      "description": "Nanny Services services from independent providers.",
      "terms": [
        "nanny services",
        "nanny services"
      ]
    },
    {
      "id": "childcare",
      "title": "Childcare",
      "image": "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=85",
      "alt": "Childcare",
      "description": "Childcare services from independent providers.",
      "terms": [
        "childcare",
        "childcare"
      ]
    },
    {
      "id": "after-school-care",
      "title": "After School Care",
      "image": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=85",
      "alt": "After School Care",
      "description": "After School Care services from independent providers.",
      "terms": [
        "after school care",
        "after school care"
      ]
    },
    {
      "id": "maternity-and-newborn-support",
      "title": "Maternity And Newborn Support",
      "image": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=85",
      "alt": "Maternity And Newborn Support",
      "description": "Maternity And Newborn Support services from independent providers.",
      "terms": [
        "maternity and newborn support",
        "maternity and newborn support"
      ]
    },
    {
      "id": "family-assistance",
      "title": "Family Assistance",
      "image": "https://images.unsplash.com/photo-1529139574466-a303027c1d8?auto=format&fit=crop&w=900&q=85",
      "alt": "Family Assistance",
      "description": "Family Assistance services from independent providers.",
      "terms": [
        "family assistance",
        "family assistance"
      ]
    },
    {
      "id": "elderly-companionship",
      "title": "Elderly Companionship",
      "image": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
      "alt": "Elderly Companionship",
      "description": "Elderly Companionship services from independent providers.",
      "terms": [
        "elderly companionship",
        "elderly companionship"
      ]
    },
    {
      "id": "supervised-activity-services",
      "title": "Supervised Activity Services",
      "image": "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
      "alt": "Supervised Activity Services",
      "description": "Supervised Activity Services services from independent providers.",
      "terms": [
        "supervised activity services",
        "supervised activity services"
      ]
    }
  ],
  "pets-animal-care": [
    {
      "id": "pet-grooming",
      "title": "Pet Grooming",
      "image": "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=900&q=85",
      "alt": "Pet Grooming",
      "description": "Pet Grooming services from independent providers.",
      "terms": [
        "pet grooming",
        "pet grooming"
      ]
    },
    {
      "id": "dog-walking",
      "title": "Dog Walking",
      "image": "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
      "alt": "Dog Walking",
      "description": "Dog Walking services from independent providers.",
      "terms": [
        "dog walking",
        "dog walking"
      ]
    },
    {
      "id": "pet-sitting",
      "title": "Pet Sitting",
      "image": "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=900&q=85",
      "alt": "Pet Sitting",
      "description": "Pet Sitting services from independent providers.",
      "terms": [
        "pet sitting",
        "pet sitting"
      ]
    },
    {
      "id": "pet-training",
      "title": "Pet Training",
      "image": "https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=900&q=85",
      "alt": "Pet Training",
      "description": "Pet Training services from independent providers.",
      "terms": [
        "pet training",
        "pet training"
      ]
    },
    {
      "id": "boarding",
      "title": "Boarding",
      "image": "https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=900&q=85",
      "alt": "Boarding",
      "description": "Boarding services from independent providers.",
      "terms": [
        "boarding",
        "boarding"
      ]
    },
    {
      "id": "animal-transport",
      "title": "Animal Transport",
      "image": "https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&q=85",
      "alt": "Animal Transport",
      "description": "Animal Transport services from independent providers.",
      "terms": [
        "animal transport",
        "animal transport"
      ]
    },
    {
      "id": "licensed-veterinary-services",
      "title": "Licensed Veterinary Services",
      "image": "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=900&q=85",
      "alt": "Licensed Veterinary Services",
      "description": "Licensed Veterinary Services services from independent providers.",
      "terms": [
        "licensed veterinary services",
        "licensed veterinary services"
      ]
    },
    {
      "id": "basic-animal-care",
      "title": "Basic Animal Care",
      "image": "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85",
      "alt": "Basic Animal Care",
      "description": "Basic Animal Care services from independent providers.",
      "terms": [
        "basic animal care",
        "basic animal care"
      ]
    }
  ],
  "creative-media": [
    {
      "id": "photography",
      "title": "Photography",
      "image": "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85",
      "alt": "Photography",
      "description": "Photography services from independent providers.",
      "terms": [
        "photography",
        "photography"
      ]
    },
    {
      "id": "videography",
      "title": "Videography",
      "image": "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85",
      "alt": "Videography",
      "description": "Videography services from independent providers.",
      "terms": [
        "videography",
        "videography"
      ]
    },
    {
      "id": "editing",
      "title": "Editing",
      "image": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=85",
      "alt": "Editing",
      "description": "Editing services from independent providers.",
      "terms": [
        "editing",
        "editing"
      ]
    },
    {
      "id": "graphic-design",
      "title": "Graphic Design",
      "image": "https://images.unsplash.com/photo-1529390079861-591de354faf5?auto=format&fit=crop&w=900&q=85",
      "alt": "Graphic Design",
      "description": "Graphic Design services from independent providers.",
      "terms": [
        "graphic design",
        "graphic design"
      ]
    },
    {
      "id": "branding",
      "title": "Branding",
      "image": "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=85",
      "alt": "Branding",
      "description": "Branding services from independent providers.",
      "terms": [
        "branding",
        "branding"
      ]
    },
    {
      "id": "illustration",
      "title": "Illustration",
      "image": "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=85",
      "alt": "Illustration",
      "description": "Illustration services from independent providers.",
      "terms": [
        "illustration",
        "illustration"
      ]
    },
    {
      "id": "copywriting",
      "title": "Copywriting",
      "image": "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=900&q=85",
      "alt": "Copywriting",
      "description": "Copywriting services from independent providers.",
      "terms": [
        "copywriting",
        "copywriting"
      ]
    },
    {
      "id": "content-production",
      "title": "Content Production",
      "image": "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85",
      "alt": "Content Production",
      "description": "Content Production services from independent providers.",
      "terms": [
        "content production",
        "content production"
      ]
    },
    {
      "id": "music-production",
      "title": "Music Production",
      "image": "https://images.unsplash.com/photo-1551717743-49959800b1f6?auto=format&fit=crop&w=900&q=85",
      "alt": "Music Production",
      "description": "Music Production services from independent providers.",
      "terms": [
        "music production",
        "music production"
      ]
    },
    {
      "id": "voice-over",
      "title": "Voice Over",
      "image": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=85",
      "alt": "Voice Over",
      "description": "Voice Over services from independent providers.",
      "terms": [
        "voice over",
        "voice over"
      ]
    },
    {
      "id": "animation",
      "title": "Animation",
      "image": "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85",
      "alt": "Animation",
      "description": "Animation services from independent providers.",
      "terms": [
        "animation",
        "animation"
      ]
    },
    {
      "id": "printing-coordination",
      "title": "Printing Coordination",
      "image": "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85",
      "alt": "Printing Coordination",
      "description": "Printing Coordination services from independent providers.",
      "terms": [
        "printing coordination",
        "printing coordination"
      ]
    }
  ],
  "cleaning-hygiene": [
    {
      "id": "home-cleaning",
      "title": "Home Cleaning",
      "image": "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
      "alt": "Home Cleaning",
      "description": "Home Cleaning services from independent providers.",
      "terms": [
        "home cleaning",
        "home cleaning"
      ]
    },
    {
      "id": "office-cleaning",
      "title": "Office Cleaning",
      "image": "https://images.unsplash.com/photo-1522335789203-8c0f9f9d?auto=format&fit=crop&w=900&q=85",
      "alt": "Office Cleaning",
      "description": "Office Cleaning services from independent providers.",
      "terms": [
        "office cleaning",
        "office cleaning"
      ]
    },
    {
      "id": "deep-cleaning",
      "title": "Deep Cleaning",
      "image": "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=900&q=85",
      "alt": "Deep Cleaning",
      "description": "Deep Cleaning services from independent providers.",
      "terms": [
        "deep cleaning",
        "deep cleaning"
      ]
    },
    {
      "id": "move-in-move-out-cleaning",
      "title": "Move In Move Out Cleaning",
      "image": "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=85",
      "alt": "Move In Move Out Cleaning",
      "description": "Move In Move Out Cleaning services from independent providers.",
      "terms": [
        "move in move out cleaning",
        "move in move out cleaning"
      ]
    },
    {
      "id": "laundry-and-ironing",
      "title": "Laundry And Ironing",
      "image": "https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?auto=format&fit=crop&w=900&q=85",
      "alt": "Laundry And Ironing",
      "description": "Laundry And Ironing services from independent providers.",
      "terms": [
        "laundry and ironing",
        "laundry and ironing"
      ]
    },
    {
      "id": "upholstery-cleaning",
      "title": "Upholstery Cleaning",
      "image": "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
      "alt": "Upholstery Cleaning",
      "description": "Upholstery Cleaning services from independent providers.",
      "terms": [
        "upholstery cleaning",
        "upholstery cleaning"
      ]
    },
    {
      "id": "sanitation",
      "title": "Sanitation",
      "image": "https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85",
      "alt": "Sanitation",
      "description": "Sanitation services from independent providers.",
      "terms": [
        "sanitation",
        "sanitation"
      ]
    },
    {
      "id": "waste-removal",
      "title": "Waste Removal",
      "image": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
      "alt": "Waste Removal",
      "description": "Waste Removal services from independent providers.",
      "terms": [
        "waste removal",
        "waste removal"
      ]
    },
    {
      "id": "hygiene-services",
      "title": "Hygiene Services",
      "image": "https://images.unsplash.com/photo-1529139574466-a303027c1d8?auto=format&fit=crop&w=900&q=85",
      "alt": "Hygiene Services",
      "description": "Hygiene Services services from independent providers.",
      "terms": [
        "hygiene services",
        "hygiene services"
      ]
    }
  ],
  "agriculture-outdoor": [
    {
      "id": "gardening",
      "title": "Gardening",
      "image": "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=900&q=85",
      "alt": "Gardening",
      "description": "Gardening services from independent providers.",
      "terms": [
        "gardening",
        "gardening"
      ]
    },
    {
      "id": "landscaping",
      "title": "Landscaping",
      "image": "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=85",
      "alt": "Landscaping",
      "description": "Landscaping services from independent providers.",
      "terms": [
        "landscaping",
        "landscaping"
      ]
    },
    {
      "id": "lawn-care",
      "title": "Lawn Care",
      "image": "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=85",
      "alt": "Lawn Care",
      "description": "Lawn Care services from independent providers.",
      "terms": [
        "lawn care",
        "lawn care"
      ]
    },
    {
      "id": "tree-care",
      "title": "Tree Care",
      "image": "https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?auto=format&fit=crop&w=900&q=85",
      "alt": "Tree Care",
      "description": "Tree Care services from independent providers.",
      "terms": [
        "tree care",
        "tree care"
      ]
    },
    {
      "id": "irrigation",
      "title": "Irrigation",
      "image": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=85",
      "alt": "Irrigation",
      "description": "Irrigation services from independent providers.",
      "terms": [
        "irrigation",
        "irrigation"
      ]
    },
    {
      "id": "fencing",
      "title": "Fencing",
      "image": "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=85",
      "alt": "Fencing",
      "description": "Fencing services from independent providers.",
      "terms": [
        "fencing",
        "fencing"
      ]
    },
    {
      "id": "farm-labour",
      "title": "Farm Labour",
      "image": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=900&q=85",
      "alt": "Farm Labour",
      "description": "Farm Labour services from independent providers.",
      "terms": [
        "farm labour",
        "farm labour"
      ]
    },
    {
      "id": "crop-support",
      "title": "Crop Support",
      "image": "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=900&q=85",
      "alt": "Crop Support",
      "description": "Crop Support services from independent providers.",
      "terms": [
        "crop support",
        "crop support"
      ]
    },
    {
      "id": "outdoor-maintenance",
      "title": "Outdoor Maintenance",
      "image": "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=900&q=85",
      "alt": "Outdoor Maintenance",
      "description": "Outdoor Maintenance services from independent providers.",
      "terms": [
        "outdoor maintenance",
        "outdoor maintenance"
      ]
    },
    {
      "id": "agricultural-equipment-operation",
      "title": "Agricultural Equipment Operation",
      "image": "https://images.unsplash.com/photo-1545239351-1141bd82e8a6?auto=format&fit=crop&w=900&q=85",
      "alt": "Agricultural Equipment Operation",
      "description": "Agricultural Equipment Operation services from independent providers.",
      "terms": [
        "agricultural equipment operation",
        "agricultural equipment operation"
      ]
    }
  ],
  "lifestyle-personal-assistance": [
    {
      "id": "personal-assistant",
      "title": "Personal Assistant",
      "image": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=85",
      "alt": "Personal Assistant",
      "description": "Personal Assistant services from independent providers.",
      "terms": [
        "personal assistant",
        "personal assistant"
      ]
    },
    {
      "id": "errands",
      "title": "Errands",
      "image": "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
      "alt": "Errands",
      "description": "Errands services from independent providers.",
      "terms": [
        "errands",
        "errands"
      ]
    },
    {
      "id": "home-organisation",
      "title": "Home Organisation",
      "image": "https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=85",
      "alt": "Home Organisation",
      "description": "Home Organisation services from independent providers.",
      "terms": [
        "home organisation",
        "home organisation"
      ]
    },
    {
      "id": "concierge",
      "title": "Concierge",
      "image": "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=85",
      "alt": "Concierge",
      "description": "Concierge services from independent providers.",
      "terms": [
        "concierge",
        "concierge"
      ]
    },
    {
      "id": "event-assistance",
      "title": "Event Assistance",
      "image": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=85",
      "alt": "Event Assistance",
      "description": "Event Assistance services from independent providers.",
      "terms": [
        "event assistance",
        "event assistance"
      ]
    },
    {
      "id": "personal-shopping-as-a-service",
      "title": "Personal Shopping As A Service",
      "image": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=85",
      "alt": "Personal Shopping As A Service",
      "description": "Personal Shopping As A Service services from independent providers.",
      "terms": [
        "personal shopping as a service",
        "personal shopping as a service"
      ]
    },
    {
      "id": "travel-planning",
      "title": "Travel Planning",
      "image": "https://images.unsplash.com/photo-1529139574466-a303027c1d8?auto=format&fit=crop&w=900&q=85",
      "alt": "Travel Planning",
      "description": "Travel Planning services from independent providers.",
      "terms": [
        "travel planning",
        "travel planning"
      ]
    },
    {
      "id": "household-support",
      "title": "Household Support",
      "image": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85",
      "alt": "Household Support",
      "description": "Household Support services from independent providers.",
      "terms": [
        "household support",
        "household support"
      ]
    },
    {
      "id": "non-clinical-personal-assistance",
      "title": "Non Clinical Personal Assistance",
      "image": "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=85",
      "alt": "Non Clinical Personal Assistance",
      "description": "Non Clinical Personal Assistance services from independent providers.",
      "terms": [
        "non clinical personal assistance",
        "non clinical personal assistance"
      ]
    }
  ]
};

export const getMarketById = (id: string) => DISCOVERY_MARKETS.find((market) => market.id === id || market.category.toLowerCase().replace(/[^a-z0-9]+/g, '-') === id);
export const getSubcategories = (marketId: string) => DISCOVERY_SUBCATEGORIES[marketId] || [];

export type MoodboardDestination = { kind: 'category' | 'subcategory'; categorySlug: string; subcategorySlug?: string };
export type MoodboardManifestEntry = { key: string; categorySlug: string; subcategorySlug?: string; position: { row: number; column: number }; shape: { rows: number; columns: number }; destination: MoodboardDestination; item: MoodboardItem };
export const DISCOVERY_CATEGORY_SLUG_BY_ID: Readonly<Record<string, string>> = {};
export const getDiscoveryCategorySlug = (marketId: string) => marketId;
export const MOODBOARD_TILE_COUNT = 64;

const categoryEntries = DISCOVERY_MARKETS.map((market) => ({ key: market.id, categorySlug: market.id, item: market }));
const subcategoryEntries = DISCOVERY_MARKETS.flatMap((market) => (DISCOVERY_SUBCATEGORIES[market.id] || []).map((subcategory) => ({
  key: `${market.id}-${subcategory.id}`, categorySlug: market.id, subcategorySlug: subcategory.id,
  item: { id: `${market.id}-${subcategory.id}`, image: subcategory.image, alt: subcategory.alt, category: market.category, title: subcategory.title },
})));
const selectedSubcategories: typeof subcategoryEntries = [];
for (let round = 0; round < 3 && selectedSubcategories.length < MOODBOARD_TILE_COUNT - categoryEntries.length; round += 1) {
  for (const market of DISCOVERY_MARKETS) {
    const subcategory = DISCOVERY_SUBCATEGORIES[market.id]?.[round];
    if (subcategory) selectedSubcategories.push(subcategoryEntries.find((entry) => entry.key === `${market.id}-${subcategory.id}`) as typeof subcategoryEntries[number]);
    if (selectedSubcategories.length >= MOODBOARD_TILE_COUNT - categoryEntries.length) break;
  }
}
export const MOODBOARD_TILE_MANIFEST: ReadonlyArray<MoodboardManifestEntry> = [...categoryEntries, ...selectedSubcategories].map((entry, index) => {
  const position = { row: Math.floor(index / 8), column: index % 8 };
  const shape = { rows: 1, columns: 1 };
  const destination: MoodboardDestination = { kind: entry.subcategorySlug ? 'subcategory' : 'category', categorySlug: entry.categorySlug, ...(entry.subcategorySlug ? { subcategorySlug: entry.subcategorySlug } : {}) };
  return { ...entry, position, shape, destination, item: { ...entry.item, position, shape, destination } };
});
