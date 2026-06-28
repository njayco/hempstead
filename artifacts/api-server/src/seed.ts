import {
  db,
  pool,
  businessesTable,
  reviewsTable,
  intentsTable,
  eventsTable,
  newsTable,
  jobsTable,
  schoolsTable,
  sportsTable,
  alertsTable,
  groupsTable,
  rewardsTable,
  promotionsTable,
  sponsorsTable,
  reportsTable,
} from "@workspace/db";

function daysFromNow(days: number, hour = 18, minute = 0): Date {
  const d = new Date("2026-06-27T00:00:00-04:00");
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function main() {
  console.log("Clearing existing seed data...");
  // Order matters for any FK-like references; clear children first.
  await db.delete(reviewsTable);
  await db.delete(intentsTable);
  await db.delete(businessesTable);
  await db.delete(eventsTable);
  await db.delete(newsTable);
  await db.delete(jobsTable);
  await db.delete(schoolsTable);
  await db.delete(sportsTable);
  await db.delete(alertsTable);
  await db.delete(groupsTable);
  await db.delete(rewardsTable);
  await db.delete(promotionsTable);
  await db.delete(sponsorsTable);
  await db.delete(reportsTable);

  console.log("Seeding businesses...");
  const businesses = await db
    .insert(businessesTable)
    .values([
      {
        name: "Main Street Diner",
        category: "Restaurants",
        description:
          "A Hempstead institution since 1978, serving hearty all-day breakfast, classic burgers, and bottomless coffee in a warm, family-friendly setting.",
        address: "112 Main Street, Hempstead, NY 11550",
        phone: "(516) 555-0142",
        email: "hello@mainstreetdiner.com",
        website: "https://mainstreetdiner.example.com",
        hours: "Mon-Sun 6:00 AM - 10:00 PM",
        imageUrl: "seed/biz-diner.png",
        services: ["Dine-in", "Takeout", "Delivery", "Catering"],
        priceRange: "$$",
        plan: "professional",
        claimed: true,
        verified: true,
        featured: true,
        rating: 4.6,
        reviewCount: 3,
        profileViews: 1284,
        latitude: 40.7062,
        longitude: -73.6187,
      },
      {
        name: "Fulton Avenue Barbershop",
        category: "Beauty & Barber",
        description:
          "Classic cuts, hot-towel shaves, and fades for the whole family. Walk-ins welcome, appointments preferred.",
        address: "245 Fulton Avenue, Hempstead, NY 11550",
        phone: "(516) 555-0177",
        email: "book@fultonbarbers.com",
        website: "https://fultonbarbers.example.com",
        hours: "Tue-Sat 9:00 AM - 7:00 PM",
        imageUrl: "seed/biz-barber.png",
        services: ["Haircuts", "Beard Trim", "Hot Shave", "Kids Cuts"],
        priceRange: "$",
        plan: "basic",
        claimed: true,
        verified: true,
        featured: true,
        rating: 4.8,
        reviewCount: 2,
        profileViews: 642,
        latitude: 40.7039,
        longitude: -73.6121,
      },
      {
        name: "Village Bake Shop",
        category: "Restaurants",
        description:
          "Artisan breads, custom cakes, and fresh pastries baked daily. Proudly serving Hempstead's celebrations big and small.",
        address: "58 Franklin Street, Hempstead, NY 11550",
        phone: "(516) 555-0190",
        email: "orders@villagebakeshop.com",
        website: "https://villagebakeshop.example.com",
        hours: "Mon-Sat 7:00 AM - 6:00 PM",
        imageUrl: "seed/biz-bakery.png",
        services: ["Custom Cakes", "Catering", "Wholesale", "Gluten-Free"],
        priceRange: "$$",
        plan: "premium",
        claimed: true,
        verified: true,
        featured: true,
        rating: 4.9,
        reviewCount: 2,
        profileViews: 2031,
        latitude: 40.7055,
        longitude: -73.6203,
      },
      {
        name: "Nichols Court Auto Repair",
        category: "Automotive",
        description:
          "Full-service auto repair and maintenance. ASE-certified technicians, honest pricing, and quick turnaround on most jobs.",
        address: "12 Nichols Court, Hempstead, NY 11550",
        phone: "(516) 555-0118",
        email: "service@nicholsauto.com",
        website: "https://nicholsauto.example.com",
        hours: "Mon-Fri 8:00 AM - 6:00 PM, Sat 8:00 AM - 2:00 PM",
        imageUrl: "seed/biz-auto.png",
        services: ["Oil Change", "Brakes", "Tires", "Inspection", "Diagnostics"],
        priceRange: "$$",
        plan: "professional",
        claimed: true,
        verified: true,
        featured: true,
        rating: 4.4,
        reviewCount: 1,
        profileViews: 877,
        latitude: 40.7068,
        longitude: -73.6159,
      },
      {
        name: "Peninsula Pharmacy",
        category: "Health & Wellness",
        description:
          "Your neighborhood pharmacy for prescriptions, vaccinations, and everyday health needs. Free local delivery available.",
        address: "330 Peninsula Boulevard, Hempstead, NY 11550",
        phone: "(516) 555-0125",
        hours: "Mon-Fri 9:00 AM - 8:00 PM, Sat-Sun 9:00 AM - 5:00 PM",
        services: ["Prescriptions", "Vaccinations", "Delivery", "Consultations"],
        priceRange: "$$",
        plan: "basic",
        claimed: true,
        verified: true,
        rating: 4.3,
        reviewCount: 0,
        profileViews: 410,
        latitude: 40.6987,
        longitude: -73.6244,
      },
      {
        name: "Front Street Grocery",
        category: "Grocery",
        description:
          "Fresh produce, international foods, and pantry staples at neighborhood prices. Family-owned and operated for over 20 years.",
        address: "77 Front Street, Hempstead, NY 11550",
        phone: "(516) 555-0163",
        hours: "Mon-Sun 7:00 AM - 9:00 PM",
        services: ["Fresh Produce", "Deli", "International Foods"],
        priceRange: "$",
        plan: "free",
        claimed: false,
        rating: 4.1,
        reviewCount: 0,
        profileViews: 233,
        latitude: 40.7041,
        longitude: -73.6178,
      },
      {
        name: "Hempstead Family Dental",
        category: "Health & Wellness",
        description:
          "Comprehensive dental care for all ages. Cleanings, cosmetic dentistry, and emergency appointments. Most insurance accepted.",
        address: "201 Greenwich Street, Suite 3, Hempstead, NY 11550",
        phone: "(516) 555-0184",
        website: "https://hempsteadfamilydental.example.com",
        hours: "Mon-Thu 8:00 AM - 5:00 PM, Fri 8:00 AM - 1:00 PM",
        services: ["Cleanings", "Fillings", "Whitening", "Emergency Care"],
        priceRange: "$$$",
        plan: "professional",
        claimed: true,
        verified: true,
        rating: 4.7,
        reviewCount: 0,
        profileViews: 556,
        latitude: 40.7012,
        longitude: -73.6135,
      },
      {
        name: "Jackson Street Hardware",
        category: "Home Services",
        description:
          "Locally owned hardware store with tools, paint, plumbing, and friendly advice. If we don't have it, we'll help you find it.",
        address: "44 Jackson Street, Hempstead, NY 11550",
        phone: "(516) 555-0151",
        hours: "Mon-Sat 8:00 AM - 7:00 PM, Sun 9:00 AM - 4:00 PM",
        services: ["Tools", "Paint", "Plumbing", "Key Cutting"],
        priceRange: "$$",
        plan: "free",
        claimed: false,
        rating: 4.5,
        reviewCount: 0,
        profileViews: 189,
        latitude: 40.7028,
        longitude: -73.6112,
      },
      {
        name: "Hofstra Bookstore Cafe",
        category: "Restaurants",
        description:
          "Coffee, light bites, and study-friendly seating near campus. A local favorite for students and residents alike.",
        address: "1000 Hempstead Turnpike, Hempstead, NY 11549",
        phone: "(516) 555-0199",
        hours: "Mon-Fri 7:00 AM - 9:00 PM, Sat-Sun 8:00 AM - 6:00 PM",
        services: ["Coffee", "Pastries", "WiFi", "Study Space"],
        priceRange: "$",
        plan: "free",
        claimed: false,
        rating: 4.2,
        reviewCount: 0,
        profileViews: 304,
        latitude: 40.7141,
        longitude: -73.6005,
      },
      {
        name: "Greenwich Tax & Accounting",
        category: "Professional Services",
        description:
          "Trusted tax preparation, bookkeeping, and small-business consulting. Serving Hempstead families and entrepreneurs.",
        address: "150 Greenwich Street, Hempstead, NY 11550",
        phone: "(516) 555-0136",
        website: "https://greenwichtax.example.com",
        hours: "Mon-Fri 9:00 AM - 6:00 PM (extended hours Jan-Apr)",
        services: ["Tax Prep", "Bookkeeping", "Payroll", "Business Consulting"],
        priceRange: "$$",
        plan: "basic",
        claimed: true,
        verified: false,
        rating: 4.6,
        reviewCount: 0,
        profileViews: 271,
        latitude: 40.7019,
        longitude: -73.6148,
      },
      {
        name: "Sunrise Cleaners",
        category: "Home Services",
        description:
          "Eco-friendly dry cleaning, alterations, and same-day service. Pickup and delivery available throughout the village.",
        address: "89 Main Street, Hempstead, NY 11550",
        phone: "(516) 555-0172",
        hours: "Mon-Fri 7:00 AM - 7:00 PM, Sat 8:00 AM - 5:00 PM",
        services: ["Dry Cleaning", "Alterations", "Pickup & Delivery"],
        priceRange: "$$",
        plan: "free",
        claimed: false,
        rating: 4.0,
        reviewCount: 0,
        profileViews: 142,
        latitude: 40.7058,
        longitude: -73.6171,
      },
      {
        name: "Village Fitness Club",
        category: "Health & Wellness",
        description:
          "24/7 gym with free weights, cardio, and group classes. First week free for Hempstead residents.",
        address: "410 Fulton Avenue, Hempstead, NY 11550",
        phone: "(516) 555-0148",
        website: "https://villagefitness.example.com",
        hours: "Open 24 hours",
        services: ["Gym", "Group Classes", "Personal Training", "Sauna"],
        priceRange: "$$",
        plan: "professional",
        claimed: true,
        verified: true,
        rating: 4.4,
        reviewCount: 0,
        profileViews: 689,
        latitude: 40.7034,
        longitude: -73.6098,
      },
    ])
    .returning();

  const byName = (name: string) => {
    const b = businesses.find((x) => x.name === name);
    if (!b) throw new Error(`Business not found: ${name}`);
    return b.id;
  };

  console.log("Seeding reviews...");
  await db.insert(reviewsTable).values([
    {
      businessId: byName("Main Street Diner"),
      authorName: "Maria G.",
      rating: 5,
      comment:
        "Best breakfast in the village. The pancakes are huge and the staff treats you like family.",
    },
    {
      businessId: byName("Main Street Diner"),
      authorName: "Darnell W.",
      rating: 4,
      comment: "Solid diner food and great coffee. Gets busy on weekends but worth the wait.",
      ownerResponse: "Thanks Darnell! We're working on faster weekend seating. See you soon!",
    },
    {
      businessId: byName("Main Street Diner"),
      authorName: "Priya S.",
      rating: 5,
      comment: "A true neighborhood gem. Reasonable prices and generous portions.",
    },
    {
      businessId: byName("Fulton Avenue Barbershop"),
      authorName: "Anthony R.",
      rating: 5,
      comment: "Cleanest fade I've had in years. These guys are real professionals.",
    },
    {
      businessId: byName("Fulton Avenue Barbershop"),
      authorName: "Kevin O.",
      rating: 5,
      comment: "Took my son for his first haircut and they were so patient. Highly recommend.",
    },
    {
      businessId: byName("Village Bake Shop"),
      authorName: "Linda M.",
      rating: 5,
      comment: "They made my daughter's birthday cake and it was stunning AND delicious.",
    },
    {
      businessId: byName("Village Bake Shop"),
      authorName: "Carlos T.",
      rating: 5,
      comment: "The sourdough is incredible. I drive across town just for their bread.",
    },
    {
      businessId: byName("Nichols Court Auto Repair"),
      authorName: "Janet F.",
      rating: 4,
      comment: "Honest mechanics who didn't upsell me. Fixed my brakes same day.",
    },
  ]);

  console.log("Seeding intents...");
  const intentTypes = ["interested", "visiting", "contacted", "ready_to_buy"];
  const intentRows: { businessId: number; type: string }[] = [];
  for (const name of [
    "Main Street Diner",
    "Village Bake Shop",
    "Nichols Court Auto Repair",
    "Fulton Avenue Barbershop",
    "Village Fitness Club",
  ]) {
    const id = byName(name);
    const count = 4 + Math.floor(Math.random() * 8);
    for (let i = 0; i < count; i++) {
      intentRows.push({
        businessId: id,
        type: intentTypes[Math.floor(Math.random() * intentTypes.length)]!,
      });
    }
  }
  await db.insert(intentsTable).values(intentRows);

  console.log("Seeding events...");
  await db.insert(eventsTable).values([
    {
      title: "Hempstead Summer Street Festival",
      description:
        "The village's biggest celebration of the season! Live music, local food vendors, kids' activities, and over 80 community booths along Main Street.",
      category: "Festival",
      organization: "Village of Hempstead",
      location: "Main Street (between Fulton & Front)",
      startDate: daysFromNow(12, 11, 0),
      endDate: daysFromNow(12, 20, 0),
      imageUrl: "seed/event-festival.png",
      status: "approved",
      featured: true,
    },
    {
      title: "Concerts in Kennedy Park: Soul Night",
      description:
        "Bring a blanket and enjoy an evening of live soul and R&B at the Kennedy Memorial Park bandshell. Free admission, food trucks on site.",
      category: "Music",
      organization: "Hempstead Parks & Recreation",
      location: "Kennedy Memorial Park",
      startDate: daysFromNow(5, 19, 0),
      endDate: daysFromNow(5, 21, 30),
      imageUrl: "seed/event-concert.png",
      status: "approved",
      featured: true,
    },
    {
      title: "Village Board Public Meeting",
      description:
        "Monthly public meeting of the Hempstead Village Board of Trustees. Residents are encouraged to attend and share comments.",
      category: "Civic",
      organization: "Village of Hempstead",
      location: "Village Hall, 99 Nichols Court",
      startDate: daysFromNow(8, 19, 0),
      status: "approved",
    },
    {
      title: "Free Community Health Screening",
      description:
        "Free blood pressure, glucose, and BMI screenings provided by local healthcare partners. No appointment needed.",
      category: "Health",
      organization: "Nassau County Dept. of Health",
      location: "Hempstead Public Library",
      startDate: daysFromNow(3, 10, 0),
      endDate: daysFromNow(3, 15, 0),
      status: "approved",
    },
    {
      title: "Small Business Saturday Workshop",
      description:
        "Learn how to grow your local business online, claim your listing on Hempstead.co, and access village grant programs.",
      category: "Business",
      organization: "Hempstead Chamber of Commerce",
      location: "Hofstra University, Student Center",
      startDate: daysFromNow(18, 9, 30),
      endDate: daysFromNow(18, 12, 30),
      status: "approved",
    },
    {
      title: "Youth Soccer Sign-Up Day",
      description:
        "Register your child for the fall youth soccer league. All skill levels welcome, ages 5-14. Scholarships available.",
      category: "Sports",
      organization: "Hempstead Youth Sports",
      location: "Kennedy Memorial Park, Field 2",
      startDate: daysFromNow(6, 10, 0),
      endDate: daysFromNow(6, 14, 0),
      status: "approved",
    },
    {
      title: "Friends of the Library Book Sale",
      description:
        "Thousands of gently used books, DVDs, and games at bargain prices. Proceeds support library programs.",
      category: "Community",
      organization: "Friends of Hempstead Library",
      location: "Hempstead Public Library",
      startDate: daysFromNow(10, 9, 0),
      endDate: daysFromNow(11, 16, 0),
      status: "pending",
    },
  ]);

  console.log("Seeding jobs...");
  await db.insert(jobsTable).values([
    {
      title: "Line Cook",
      type: "job",
      organization: "Main Street Diner",
      location: "Hempstead, NY",
      description:
        "Seeking an experienced line cook for a busy, family-owned diner. Breakfast and grill experience preferred. Competitive pay plus tips.",
      compensation: "$18-$22/hour",
      featured: true,
      postedAt: daysFromNow(-3, 9, 0),
    },
    {
      title: "Part-Time Pharmacy Technician",
      type: "job",
      organization: "Peninsula Pharmacy",
      location: "Hempstead, NY",
      description:
        "Assist pharmacists with prescription processing and customer service. Certification preferred but will train the right candidate.",
      compensation: "$19/hour",
      postedAt: daysFromNow(-6, 10, 0),
    },
    {
      title: "Recreation Program Assistant",
      type: "internship",
      organization: "Village of Hempstead Parks & Rec",
      location: "Hempstead, NY",
      description:
        "Support summer youth programs at Kennedy Memorial Park. Great role for college students and educators. CPR certification a plus.",
      compensation: "$16/hour",
      applyUrl: "https://hempsteadny.gov/jobs",
      postedAt: daysFromNow(-1, 8, 0),
    },
    {
      title: "Automotive Technician",
      type: "job",
      organization: "Nichols Court Auto Repair",
      location: "Hempstead, NY",
      description:
        "ASE-certified technician needed for general repairs and diagnostics. Established shop with steady clientele and great team.",
      compensation: "$28-$35/hour",
      featured: true,
      postedAt: daysFromNow(-9, 9, 0),
    },
    {
      title: "Front Desk Associate",
      type: "job",
      organization: "Village Fitness Club",
      location: "Hempstead, NY",
      description:
        "Welcome members, manage check-ins, and keep the facility running smoothly. Flexible evening and weekend shifts available.",
      compensation: "$16-$18/hour",
      postedAt: daysFromNow(-4, 11, 0),
    },
    {
      title: "Bilingual Customer Service Rep",
      type: "job",
      organization: "Greenwich Tax & Accounting",
      location: "Hempstead, NY",
      description:
        "Spanish/English bilingual representative to support clients during tax season and year-round. Office experience preferred.",
      compensation: "$45,000-$52,000/year",
      postedAt: daysFromNow(-7, 10, 0),
    },
    {
      title: "Teacher's Aide",
      type: "job",
      organization: "Hempstead Union Free School District",
      location: "Hempstead, NY",
      description:
        "Support classroom instruction and student supervision at the elementary level. Requires NYS clearance and high school diploma.",
      compensation: "$32,000-$38,000/year",
      applyUrl: "https://hempsteadschools.org/careers",
      postedAt: daysFromNow(-11, 9, 0),
    },
  ]);

  console.log("Seeding schools...");
  await db.insert(schoolsTable).values([
    {
      name: "Hempstead High School",
      type: "high",
      address: "201 President Street, Hempstead, NY 11550",
      phone: "(516) 434-4200",
      website: "https://hhs.hempsteadschools.org/",
      description:
        "The flagship public high school of the Hempstead Union Free School District, home of the Tigers, serving grades 9-12 with college-prep, CTE, and arts programs.",
      mascot: "Tigers",
      gradeRange: "9-12",
      imageUrl: "seed/school-high.png",
    },
    {
      name: "Alverta B. Gray Schultz Middle School",
      type: "middle",
      address: "70 Greenwich Street, Hempstead, NY 11550",
      phone: "(516) 434-4300",
      website: "https://abgsms.hempsteadschools.org/",
      description:
        "Serving grades 6-8 with a focus on STEM enrichment, music, and student leadership programs.",
      mascot: "Panthers",
      gradeRange: "6-8",
    },
    {
      name: "Barack Obama Elementary School",
      type: "elementary",
      address: "176 William Street, Hempstead, NY 11550",
      phone: "(516) 434-4400",
      website: "https://boes.hempsteadschools.org/",
      description:
        "Elementary school serving the Hempstead community with a commitment to academic excellence and student development for grades K-5.",
      gradeRange: "K-5",
    },
    {
      name: "David Paterson Elementary School",
      type: "elementary",
      address: "40 Fulton Street, Hempstead, NY 11550",
      phone: "(516) 434-4450",
      website: "https://dpes.hempsteadschools.org/",
      description:
        "Elementary school in the heart of Hempstead serving grades K-5 with a strong focus on literacy and community engagement.",
      gradeRange: "K-5",
    },
    {
      name: "Jackson Elementary School",
      type: "elementary",
      address: "451 Jackson Street, Hempstead, NY 11550",
      phone: "(516) 434-4650",
      website: "https://jmes.hempsteadschools.org/",
      description:
        "A welcoming neighborhood elementary school serving grades K-5 with bilingual education and after-school care.",
      mascot: "Cubs",
      gradeRange: "K-5",
    },
    {
      name: "Joseph A. McNeil Elementary School",
      type: "elementary",
      address: "335 South Franklin Street, Hempstead, NY 11550",
      phone: "(516) 434-4500",
      website: "https://james.hempsteadschools.org/",
      description:
        "Honoring the legacy of civil rights pioneer Joseph A. McNeil, this school serves grades K-5 with a focus on equity, academic achievement, and community pride.",
      gradeRange: "K-5",
    },
    {
      name: "Prospect Elementary School",
      type: "elementary",
      address: "265 Peninsula Boulevard, Hempstead, NY 11550",
      phone: "(516) 434-4701",
      website: "https://pes.hempsteadschools.org/",
      description:
        "Community elementary school emphasizing literacy, the arts, and family engagement for grades K-5.",
      mascot: "Eagles",
      gradeRange: "K-5",
    },
    {
      name: "Rhodes Academy Elementary School",
      type: "elementary",
      address: "270 Washington Street, Hempstead, NY 11550",
      phone: "(516) 434-4800",
      website: "https://raes.hempsteadschools.org/",
      description:
        "The Rhodes Academy for the Humanities and the Arts offers an enriched elementary curriculum integrating creative arts with core academics for grades K-5.",
      gradeRange: "K-5",
    },
    {
      name: "Hofstra University",
      type: "private",
      address: "1000 Hempstead Turnpike, Hempstead, NY 11549",
      phone: "(516) 463-6600",
      website: "https://hofstra.edu",
      description:
        "A private research university in Hempstead offering undergraduate and graduate programs across the arts, sciences, business, law, and medicine.",
      mascot: "Pride",
      gradeRange: "Undergraduate & Graduate",
    },
    {
      name: "St. Ladislaus Catholic Academy",
      type: "private",
      address: "33 Hilton Avenue, Hempstead, NY 11550",
      phone: "(516) 483-3030",
      website: "https://www.stladislaus.org/",
      description:
        "A faith-based private academy serving grades K-8 with small class sizes and a values-centered curriculum.",
      mascot: "Saints",
      gradeRange: "K-8",
    },
  ]);

  console.log("Seeding sports...");
  await db.insert(sportsTable).values([
    {
      sport: "Football",
      league: "Nassau County HS",
      homeTeam: "Hempstead Tigers",
      awayTeam: "Uniondale Knights",
      homeScore: 28,
      awayScore: 21,
      location: "Hempstead HS Field",
      date: daysFromNow(-4, 19, 0),
      status: "final",
    },
    {
      sport: "Basketball",
      league: "Nassau County HS",
      homeTeam: "Hempstead Tigers",
      awayTeam: "Freeport Red Devils",
      homeScore: 64,
      awayScore: 58,
      location: "Hempstead HS Gym",
      date: daysFromNow(-9, 18, 30),
      status: "final",
    },
    {
      sport: "Soccer",
      league: "Youth Rec League",
      homeTeam: "Hempstead United U12",
      awayTeam: "Garden City Strikers U12",
      homeScore: 2,
      awayScore: 2,
      location: "Kennedy Memorial Park, Field 1",
      date: daysFromNow(-2, 17, 0),
      status: "final",
    },
    {
      sport: "Basketball",
      league: "Nassau County HS",
      homeTeam: "Hempstead Tigers",
      awayTeam: "Westbury Green Wave",
      location: "Westbury HS Gym",
      date: daysFromNow(3, 18, 0),
      status: "scheduled",
    },
    {
      sport: "Baseball",
      league: "Nassau County HS",
      homeTeam: "Hempstead Tigers",
      awayTeam: "Roosevelt Rough Riders",
      location: "Kennedy Memorial Park, Diamond 2",
      date: daysFromNow(5, 16, 0),
      status: "scheduled",
    },
    {
      sport: "Soccer",
      league: "Youth Rec League",
      homeTeam: "Hempstead United U10",
      awayTeam: "Hempstead United U10 Gold",
      location: "Kennedy Memorial Park, Field 2",
      date: daysFromNow(7, 10, 0),
      status: "scheduled",
    },
    {
      sport: "Track & Field",
      league: "Nassau County HS",
      homeTeam: "Hempstead Tigers",
      awayTeam: "County Invitational",
      location: "Mitchel Athletic Complex",
      date: daysFromNow(9, 9, 0),
      status: "scheduled",
    },
  ]);

  console.log("Seeding alerts...");
  await db.insert(alertsTable).values([
    {
      title: "Heat Advisory in Effect",
      message:
        "A heat advisory is in effect through Friday evening. Stay hydrated, check on neighbors, and visit cooling centers at the library and Village Hall.",
      severity: "warning",
      area: "Village-wide",
      active: true,
    },
    {
      title: "Water Main Repair on Fulton Avenue",
      message:
        "Crews are repairing a water main on Fulton Avenue between Main and Franklin. Expect lane closures and possible low water pressure until 6 PM.",
      severity: "info",
      area: "Fulton Avenue",
      active: true,
    },
    {
      title: "Severe Thunderstorm Watch",
      message:
        "The National Weather Service has issued a severe thunderstorm watch for Nassau County. Secure outdoor items and avoid flooded roadways.",
      severity: "emergency",
      area: "Nassau County",
      active: true,
    },
    {
      title: "Street Sweeping Resumes Monday",
      message:
        "Regular street sweeping resumes Monday. Please observe posted parking signs to avoid ticketing.",
      severity: "info",
      area: "Village-wide",
      active: false,
    },
  ]);

  console.log("Seeding groups...");
  await db.insert(groupsTable).values([
    {
      name: "Hempstead Community Volunteers",
      description:
        "Neighbors helping neighbors through cleanups, food drives, and seasonal service projects across the village.",
      category: "Volunteering",
      memberCount: 342,
      imageUrl: "seed/group-volunteers.png",
    },
    {
      name: "Main Street Merchants Association",
      description:
        "A network of local business owners collaborating on events, promotions, and downtown revitalization.",
      category: "Business",
      memberCount: 87,
    },
    {
      name: "Hempstead Parents Network",
      description:
        "A supportive group for parents to share resources, organize playdates, and advocate for local schools.",
      category: "Family",
      memberCount: 514,
    },
    {
      name: "Tigers Booster Club",
      description:
        "Supporting Hempstead High School athletics through fundraising, game-day spirit, and student scholarships.",
      category: "Sports",
      memberCount: 268,
    },
    {
      name: "Green Hempstead Initiative",
      description:
        "Residents working toward a cleaner, greener village through tree plantings, recycling drives, and sustainability education.",
      category: "Environment",
      memberCount: 196,
    },
    {
      name: "Hempstead Faith Coalition",
      description:
        "An interfaith group of local congregations partnering on community meals, youth mentoring, and outreach.",
      category: "Community",
      memberCount: 421,
    },
    {
      name: "Hempstead Arts & Culture Collective",
      description:
        "Local artists, musicians, and creatives organizing exhibitions, open mics, and public art projects.",
      category: "Arts",
      memberCount: 153,
    },
  ]);

  console.log("Seeding rewards...");
  await db.insert(rewardsTable).values([
    {
      title: "$10 Off at Main Street Diner",
      description: "Redeem your points for $10 off any order of $30 or more at Main Street Diner.",
      pointsCost: 500,
      sponsor: "Main Street Diner",
    },
    {
      title: "Free Haircut at Fulton Avenue Barbershop",
      description: "Enjoy a complimentary classic haircut. Appointment recommended.",
      pointsCost: 800,
      sponsor: "Fulton Avenue Barbershop",
    },
    {
      title: "Dozen Pastries from Village Bake Shop",
      description: "Treat yourself to a baker's dozen of assorted fresh pastries.",
      pointsCost: 650,
      sponsor: "Village Bake Shop",
    },
    {
      title: "Free Oil Change at Nichols Court Auto",
      description: "Standard oil change and multi-point inspection on the house.",
      pointsCost: 1200,
      sponsor: "Nichols Court Auto Repair",
    },
    {
      title: "One-Week Gym Pass",
      description: "Try Village Fitness Club free for a full week, including group classes.",
      pointsCost: 400,
      sponsor: "Village Fitness Club",
    },
    {
      title: "Hempstead.co Tote Bag",
      description: "Show your community pride with an exclusive Hempstead.co canvas tote.",
      pointsCost: 300,
      sponsor: "Village of Hempstead",
    },
    {
      title: "VIP Festival Seating",
      description: "Reserved seating for two at the next Concerts in Kennedy Park event.",
      pointsCost: 900,
      sponsor: "Hempstead Parks & Recreation",
    },
    {
      title: "$25 Front Street Grocery Gift Card",
      description: "Redeem points toward groceries at Front Street Grocery.",
      pointsCost: 1500,
      sponsor: "Front Street Grocery",
    },
  ]);

  console.log("Seeding promotions...");
  await db.insert(promotionsTable).values([
    {
      businessId: byName("Main Street Diner"),
      title: "Free Coffee with Any Breakfast",
      description:
        "Mention Hempstead.co and get a free bottomless coffee with any breakfast entrée, weekdays before 10 AM.",
      active: true,
    },
    {
      businessId: byName("Village Bake Shop"),
      title: "10% Off Custom Cake Orders",
      description:
        "Save 10% on any custom cake ordered through the end of the month. Perfect for graduations and birthdays.",
      active: true,
    },
    {
      businessId: byName("Village Fitness Club"),
      title: "First Week Free for Residents",
      description:
        "New members who live in the Village of Hempstead get their first full week free, including all group classes.",
      active: true,
    },
    {
      businessId: byName("Nichols Court Auto Repair"),
      title: "$20 Off Brake Service",
      description: "Spring brake special — $20 off any brake job. Expired offer kept for records.",
      active: false,
    },
  ]);

  console.log("Seeding sponsors...");
  await db.insert(sponsorsTable).values([
    {
      name: "Hempstead Chamber of Commerce",
      website: "https://hempsteadchamber.example.com",
      tier: "platinum",
      active: true,
    },
    {
      name: "Long Island Community Bank",
      website: "https://licommunitybank.example.com",
      tier: "gold",
      active: true,
    },
    {
      name: "Nassau Health Partners",
      website: "https://nassauhealth.example.com",
      tier: "silver",
      active: true,
    },
    {
      name: "Village Bake Shop",
      tier: "community",
      active: true,
    },
  ]);

  console.log("Seeding reports...");
  await db.insert(reportsTable).values([
    {
      targetType: "review",
      targetId: 1,
      reason: "Spam or advertising",
      details: "This review looks like it was posted by a competitor.",
      reporterName: "Maria G.",
      status: "open",
    },
    {
      targetType: "business",
      targetId: byName("Front Street Grocery"),
      reason: "Incorrect information",
      details: "The listed hours are out of date.",
      reporterName: "Darnell W.",
      status: "open",
    },
    {
      targetType: "event",
      targetId: 1,
      reason: "Inappropriate content",
      reporterName: "Anonymous",
      status: "resolved",
    },
  ]);

  console.log("Seed complete.");
}

main()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Seed failed:", err);
    await pool.end();
    process.exit(1);
  });
