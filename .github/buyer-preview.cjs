const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright");
const origin = "http://127.0.0.1:4173";
const id = "000000000000000000000001";
const home = { _id:id, name:"Courtyard home", address:"Peshawar", regularPrice:1200, currency:"USD", type:"rent", beds:3, baths:2, images:[] };
const confirmationDate = "2026-12-19T12:00:00.000Z";
const unconfirmedHome = {...home,_id:"000000000000000000000008",name:"Unconfirmed rental",listingStatus:"active"};
const saleHome = {...home,_id:"000000000000000000000009",name:"Home for sale",type:"sale",listingStatus:"active"};
const user = { _id:"000000000000000000000002", username:"Buyer", email:"buyer@example.test", role:"buyer", preferredCurrency:"EUR" };
async function checkServiceJourney(browser, options) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(12000);
  let role = "buyer";
  let approved = false;
  let request;
  let quote;
  let review;
  const provider = { businessName: "Courtyard Property Services", username: "courtyard-services" };
  let reviewedProfile;
  const readNotifications = new Set();
  const quoteActivity = [];
  const notificationKind = () => {
    if (role === "provider" && review) return "review";
    if (role === "provider" && approved && request) {
      return ["accepted","done"].includes(request.status) ? "quote-accepted" : "request";
    }
    if (role === "buyer" && request?.status === "done") return "job-completed";
    return role === "buyer" && quote ? "quote" : null;
  };
  const requestPath = "/api/service-requests/"+id;
  try {
    await page.route("**/api/**", async route => {
      const { pathname:path } = new URL(route.request().url());
      const method = route.request().method();
      const body = () => route.request().postDataJSON();
      if (path === "/api/auth/me") return route.fulfill({json:{...user,role}});
      if (path === "/api/service-requests/notifications/read") {
        assert.ok(body().through);
        readNotifications.add(notificationKind());
        return route.fulfill({json:{success:true}});
      }
      if (path === "/api/service-requests/notifications") {
        const kind = notificationKind();
        const unread = Boolean(kind && !readNotifications.has(kind));
        const items = kind ? [{id,kind,unread,title:request.title,requestId:id}] : [];
        if (role === "buyer" && request) {
          for (const changed of quoteActivity) {
            items.push({id:changed,kind:changed,unread:true,title:request.title,requestId:id});
          }
        }
        return route.fulfill({json:{items,unread:items.filter(item=>item.unread).length,through:new Date().toISOString()}});
      }
      if (path === "/api/provider/me") return route.fulfill({json:reviewedProfile || null});
      if (path === "/api/provider/profile" && method === "PUT") {
        const changes = body();
        assert.equal(changes.acceptsUrgentCalls,true);
        assert.equal(changes.neighborhoods,"Hayatabad, University Town");
        assert.equal(changes.workOffered,"Leak repairs, lighting installation, and camera maintenance.");
        reviewedProfile = {...changes,_id:id,neighborhoods:changes.neighborhoods.split(", "),serviceAreas:["Peshawar"],approvalStatus:"pending"};
        return route.fulfill({json:reviewedProfile});
      }
      if (path === "/api/provider/"+id) return route.fulfill({json:reviewedProfile});
      if (path === "/api/provider") {
        const category = new URL(route.request().url()).searchParams.get("category");
        return route.fulfill({json:{providers:category && reviewedProfile?.approvalStatus==="approved" ? [{...reviewedProfile,categories:[category]}] : []}});
      }
      if (path === "/api/service-requests/mine") {
        const target = new URL(route.request().url()).searchParams.get("requestId");
        // A completed request can fall outside the latest 50 results.
        const visible = request && (request.status !== "done" || target === id);
        return route.fulfill({json:{requests:visible ? [{...request,hasMatchingProvider:approved,quotes:quote ? [quote] : [],review}] : []}});
      }
      if (path === "/api/service-requests" && method === "POST") {
        assert.equal(body().category,"cctv_alarms");
        assert.equal(body().city,"Peshawar");
        assert.equal(body().neighborhood,"Hayatabad");
        request = {...body(),_id:id,status:"open"};
        return route.fulfill({status:201,json:request});
      }
      if (path === "/api/provider/jobs") {
        const isOpen = request && ["open","quoted"].includes(request.status);
        return route.fulfill({json:{pendingApproval:!approved,jobs:approved && isOpen ? [{...request,address:undefined,myQuote:quote}] : []}});
      }
      if (path === "/api/provider/jobs/"+id+"/quote" && method === "POST") {
        if (quote) quoteActivity.push("quote-updated");
        quote = {...body(),_id:id,provider,available:true,status:"pending",updatedAt:new Date().toISOString()};
        request.status = "quoted";
        return route.fulfill({json:quote});
      }
      if (path === "/api/provider/quotes") return route.fulfill({json:{quotes:quote ? [{...quote,serviceRequestRef:request}] : []}});
      if (path === "/api/provider/quotes/"+id && method === "DELETE") {
        quoteActivity.push("quote-withdrawn");
        quote = null;
        request.status = "open";
        return route.fulfill({json:{success:true}});
      }
      if (path === requestPath+"/quotes/"+id+"/accept" && method === "POST") {
        assert.equal(body().reviewedUpdatedAt,quote.updatedAt);
        quote = {...quote,status:"accepted",available:false};
        request = {...request,status:"accepted",assignedProviderRef:provider};
        return route.fulfill({json:request});
      }
      if (path === "/api/provider/assignments") {
        return route.fulfill({json:{assignments:request?.assignedProviderRef ? [{...request,myReview:review}] : []}});
      }
      if (path === requestPath+"/status" && method === "PATCH") {
        assert.equal(body().status,"done");
        request.status = "done";
        return route.fulfill({json:request});
      }
      if (path === requestPath+"/review" && method === "POST") {
        review = body();
        return route.fulfill({status:201,json:review});
      }
      return route.fulfill({json:{rates:{USD:1}}});
    });
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto(origin+"/providers");
    role = "provider";
    await page.goto(origin+"/provider/profile");
    await page.getByLabel("Business name",{exact:true}).fill(provider.businessName);
    for (const category of ["Plumbing","Electrical","CCTV and alarms"]) {
      await page.getByRole("checkbox",{name:category,exact:true}).check();
    }
    await page.getByLabel(/Cities you serve/).fill("Peshawar");
    await page.getByLabel(/Neighborhoods you cover/).fill("Hayatabad, University Town");
    await page.getByLabel("Work you offer",{exact:true}).fill("Leak repairs, lighting installation, and camera maintenance.");
    await page.getByLabel(/Do you take urgent calls/).selectOption("true");
    await page.getByLabel(/Public phone/).fill("+923011234567");
    await fits();
    await page.getByRole("button",{name:"Submit profile for review",exact:true}).click();
    await page.getByText(/Pending approval. Your profile is private/).waitFor();
    reviewedProfile.approvalStatus = "approved";
    role = "buyer";
    await page.goto(origin+"/providers/"+id);
    await page.getByText("Hayatabad, University Town",{exact:true}).waitFor();
    await page.getByText(reviewedProfile.workOffered,{exact:true}).waitFor();
    await page.getByText("Accepts urgent calls",{exact:true}).waitFor();
    assert.equal(await page.getByRole("link",{name:/Call/}).getAttribute("href"),"tel:+923011234567");
    await fits();
    await page.goto(origin+"/providers");
    const shortcuts = page.getByRole("navigation",{name:"Find property services"});
    for (const [browse, requestLabel, category] of [
      ["Browse plumbers","Request plumbing","plumbing"],
      ["Browse electricians","Request electrical","electrical"],
      ["Browse cctv and alarms","Request cctv and alarms","cctv_alarms"],
    ]) {
      await shortcuts.getByRole("link",{name:browse,exact:true}).click();
      await page.waitForURL(url=>url.pathname==="/providers" && url.searchParams.get("category")===category);
      await page.getByRole("link",{name:provider.businessName,exact:true}).waitFor();
      await page.getByText("Accepts urgent calls",{exact:true}).waitFor();
      await fits();
      await shortcuts.getByRole("link",{name:requestLabel,exact:true}).click();
      const select = page.getByLabel("Service category");
      await select.waitFor();
      assert.equal(await select.inputValue(),category);
      if (category !== "cctv_alarms") await page.goBack();
    }
    await page.getByLabel("Request title").fill("Check the entry camera");
    await page.getByLabel("Describe the work").fill("The entry camera needs inspection and maintenance.");
    await page.getByLabel("City",{exact:true}).fill("Peshawar");
    await page.getByLabel("Neighborhood",{exact:true}).fill("Hayatabad");
    await page.getByLabel(/Exact address/).fill("Private fixture address");
    await fits();
    await page.getByRole("button",{name:"Submit request",exact:true}).press("Enter");
    await page.getByText(/No approved provider covers this area for this service right now/).waitFor();

    role = "provider";
    await page.goto(origin+"/provider/jobs");
    await page.getByRole("navigation",{name:"Provider work sections"}).getByRole("link",{name:"Assigned work"}).waitFor();
    await page.getByRole("link",{name:"service profile",exact:true}).waitFor();
    approved = true;
    await page.reload();
    const jobs = page.getByRole("region",{name:"Available requests"});
    const myQuotes = page.getByRole("region",{name:"My quotes"});
    const assignments = page.getByRole("region",{name:"Assigned work"});
    await jobs.getByText("Send a price and describe what the quote covers.",{exact:true}).waitFor();
    await jobs.getByText(/Peshawar · Hayatabad/).waitFor();
    assert.equal(await jobs.getByText("Private fixture address",{exact:true}).count(),0);
    const bell = page.getByRole("button",{name:/Service notifications/});
    const notice = page.getByRole("region",{name:"Service notifications"});
    await bell.click();
    await notice.getByRole("link",{name:/Matching service request/}).waitFor();
    await notice.getByRole("button",{name:"Mark all as read",exact:true}).click();
    await notice.getByRole("link",{name:/Matching service request/}).waitFor();
    await page.getByRole("button",{name:"Service notifications",exact:true}).waitFor();
    await fits();
    await bell.click();
    const amount = jobs.getByLabel("Quote amount");
    const send = async () => {
      await jobs.getByText("Write a quote",{exact:true}).click();
      await amount.fill("125.25");
      await jobs.getByRole("button",{name:"Submit quote",exact:true}).press("Enter");
      await myQuotes.getByText("Awaiting decision",{exact:true}).waitFor();
    };
    await send();
    await jobs.getByText("Edit quote",{exact:true}).click();
    await amount.fill("150.50");
    await jobs.getByRole("button",{name:"Save quote changes",exact:true}).press("Enter");
    await myQuotes.getByText(/USD\s+150\.50/).waitFor();
    await myQuotes.getByRole("button",{name:"Withdraw quote",exact:true}).press("Enter");
    await myQuotes.getByText("You haven’t submitted a quote yet.",{exact:true}).waitFor();
    await send();
    await fits();

    role = "buyer";
    await page.goto(origin+"/service-requests");
    await page.getByText(/Compare prices and messages/).waitFor();
    await bell.click();
    await notice.getByRole("link",{name:/New quote received/}).click();
    await page.waitForURL(url=>url.searchParams.get("requestId")===id && url.hash==="#service-request-"+id);
    await page.waitForFunction(id=>document.activeElement?.id==="service-request-"+id,id);
    await fits();
    await bell.click();
    await notice.getByRole("link",{name:/Provider updated a quote.*Unread/}).click();
    await page.waitForURL(url=>url.searchParams.get("requestId")===id && url.hash==="#service-request-"+id);
    await page.waitForFunction(id=>document.activeElement?.id==="service-request-"+id,id);
    await bell.click();
    await notice.getByRole("link",{name:/Provider withdrew a quote.*Unread/}).click();
    await notice.waitFor({state:"hidden"});
    await page.waitForFunction(id=>document.activeElement?.id==="service-request-"+id,id);
    await page.getByRole("button",{name:"Accept quote",exact:true}).press("Enter");
    await page.getByRole("button",{name:"Confirm quote",exact:true}).press("Enter");
    await page.getByRole("heading",{name:"Agreed quote and history",exact:true}).waitFor();
    await page.getByText(/USD\s+125\.25/).waitFor();
    assert.equal(await page.getByRole("button",{name:"Accept quote",exact:true}).count(),0);

    role = "provider";
    await page.goto(origin+"/providers");
    await bell.click();
    await notice.getByRole("link",{name:/Your quote was accepted.*Unread/}).click();
    await page.waitForURL(url=>url.pathname==="/provider/jobs" && url.hash==="#assignment-"+id);
    await page.waitForFunction(id=>document.activeElement?.id==="assignment-"+id,id);
    await assignments.getByText(/Arrange the work with the customer/).waitFor();
    await assignments.getByText("Private fixture address",{exact:true}).waitFor();
    await assignments.getByRole("button",{name:"Mark complete",exact:true}).press("Enter");
    await assignments.getByRole("button",{name:"Confirm completion",exact:true}).press("Enter");
    await assignments.getByText("Completed",{exact:true}).waitFor();

    role = "buyer";
    await page.goto(origin+"/providers");
    await bell.click();
    await notice.getByRole("link",{name:/Job completed.*Unread/}).click();
    await page.waitForURL(url=>url.pathname==="/service-requests" && url.searchParams.get("requestId")===id && url.hash==="#service-request-"+id);
    await page.waitForFunction(id=>document.activeElement?.id==="service-request-"+id,id);
    await page.getByText("Leave a review for your provider.",{exact:true}).waitFor();
    await page.getByText("Leave a review",{exact:true}).click();
    await page.getByLabel("Rating",{exact:true}).selectOption("5");
    await page.getByRole("button",{name:"Submit review",exact:true}).press("Enter");
    await page.getByRole("heading",{name:"Your review",exact:true}).waitFor();
    role = "provider";
    await page.goto(origin+"/providers");
    await bell.click();
    await notice.getByRole("link",{name:/New customer review.*Unread/}).click();
    await page.waitForURL(url=>url.pathname==="/provider/jobs" && url.searchParams.get("reviewJob")===id && url.hash==="#review-"+id);
    const reviewSection = page.getByRole("region",{name:"Customer review"});
    await reviewSection.getByText("5 out of 5 stars",{exact:true}).waitFor();
    await page.waitForFunction(id=>document.activeElement?.id==="review-"+id,id);
    await fits();
  } finally {
    await page.close();
  }
}

async function checkTenancyJourney(browser, options) {
  const page = await browser.newPage({...options,acceptDownloads:true});
  page.setDefaultTimeout(12000);
  const tenancyPath = "/api/tenancy/"+id;
  const documentId = "000000000000000000000005";
  const documentPath = tenancyPath+"/documents/"+documentId;
  const bytes = Buffer.from("%PDF-1.4 fixture");
  const landlord = {...user,role:"owner"};
  const tenant = {...user,_id:"000000000000000000000007",username:"Tenant",role:"buyer"};
  let account = landlord;
  let tenancy;
  let creates = 0;
  let uploads = 0;
  try {
    await page.route("**/api/**", async route => {
      const {pathname:path} = new URL(route.request().url());
      const method = route.request().method();
      if (path === "/api/auth/me") return route.fulfill({json:account});
      if (path === "/api/listing/mine") return route.fulfill({json:{listings:[home]}});
      if (path === "/api/tenancy/owned") return route.fulfill({json:{tenancies:tenancy && account===landlord ? [tenancy] : []}});
      if (path === "/api/tenancy/mine") return route.fulfill({json:{tenancies:tenancy && account===tenant ? [tenancy] : []}});
      if (path === "/api/tenancy" && method === "POST") {
        const body = route.request().postDataJSON();
        assert.equal(body.listingId,id);
        assert.equal(body.tenantEmail,"tenant@example.test");
        assert.equal(body.rentAmount,"1100");
        assert.equal(body.dueDay,"5");
        if (++creates === 1) return route.fulfill({status:503,json:{message:"Tenancy setup temporarily unavailable"}});
        tenancy = {...body,_id:id,listingRef:home,ownerRef:landlord,tenantRef:tenant,status:"active",documents:[],nextRentDue:"2027-01-05",updatedAt:"2026-12-19T00:00:00.000Z"};
        return route.fulfill({status:201,json:tenancy});
      }
      if (path === tenancyPath && [landlord,tenant].includes(account)) {
        if (method === "PATCH") {
          const body = route.request().postDataJSON();
          assert.equal(account,landlord);
          assert.equal(body.reviewedUpdatedAt,tenancy.updatedAt);
          tenancy = {...tenancy,...body,nextRentDue:null};
        }
        return route.fulfill({json:tenancy});
      }
      if (path === tenancyPath+"/documents" && method === "POST") {
        assert.equal(account,landlord);
        if (++uploads === 1) return route.fulfill({status:503,json:{message:"Document upload temporarily unavailable"}});
        assert.match((await route.request().allHeaders())["content-type"], /^multipart\/form-data; boundary=/i);
        tenancy.documents = [{_id:documentId,name:"Signed lease",available:true},{_id:"legacy",name:"Old lease",available:false}];
        return route.fulfill({status:201,json:tenancy.documents[0]});
      }
      if (path === documentPath && method === "GET" && account===tenant) {
        return route.fulfill({contentType:"application/pdf",headers:{"Content-Disposition":"attachment; filename=lease.pdf","Cache-Control":"private, no-store"},body:bytes});
      }
      if (path === documentPath && method === "DELETE" && account===landlord) {
        tenancy.documents = tenancy.documents.filter(item=>item._id!==documentId);
        return route.fulfill({json:{success:true}});
      }
      if (path.startsWith(tenancyPath)) return route.fulfill({status:404,headers:{"Cache-Control":"private, no-store"},json:{message:"Tenancy not found"}});
      return route.fulfill({json:{rates:{USD:1}}});
    });
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto(origin+"/tenancies");
    await page.getByRole("navigation",{name:"Tenancy sections"}).getByRole("link",{name:"Properties you rent",exact:true}).waitFor();
    await page.getByRole("button",{name:"New tenancy",exact:true}).press("Enter");
    await page.getByLabel("Rental property").selectOption(id);
    await page.getByLabel("Tenant account email",{exact:false}).fill("tenant@example.test");
    await page.getByLabel("Monthly rent",{exact:true}).fill("1100");
    await page.getByLabel("Start date",{exact:true}).fill("2026-12-19");
    await page.getByLabel("Monthly due day",{exact:true}).fill("5");
    await fits();
    const create = page.getByRole("button",{name:"Create tenancy",exact:true});
    await create.press("Enter");
    await page.getByRole("alert").filter({hasText:"Tenancy setup temporarily unavailable"}).waitFor();
    assert.equal(await page.getByLabel("Rental property").inputValue(),id);
    assert.equal(await page.getByLabel("Tenant account email",{exact:false}).inputValue(),"tenant@example.test");
    assert.equal(await page.getByLabel("Monthly rent",{exact:true}).inputValue(),"1100");
    assert.equal(await page.getByLabel("Start date",{exact:true}).inputValue(),"2026-12-19");
    assert.equal(await page.getByLabel("Monthly due day",{exact:true}).inputValue(),"5");
    await create.press("Enter");
    await page.getByText(/Tenancy created/).waitFor();
    await page.getByText("Day 5 of each month",{exact:true}).waitFor();
    await page.getByText("Jan 5, 2027",{exact:true}).waitFor();
    await page.getByRole("link",{name:"Share a document",exact:true}).click();
    await page.waitForURL(url=>url.hash==="#share-document");
    const docs = page.getByRole("region",{name:"Shared documents"});
    const file = docs.getByLabel("Choose document");
    const title = docs.getByLabel("Document name (optional)",{exact:true});
    await title.fill("Signed lease");
    await file.setInputFiles({name:"lease.pdf",mimeType:"application/pdf",buffer:bytes});
    const share = docs.getByRole("button",{name:"Share document",exact:true});
    await share.press("Enter");
    await docs.getByText("Document upload temporarily unavailable",{exact:true}).waitFor();
    assert.equal(await title.inputValue(),"Signed lease");
    assert.equal(await file.evaluate(input => input.files[0]?.name),"lease.pdf");
    await share.press("Enter");
    await docs.getByRole("link",{name:"Download Signed lease",exact:true}).waitFor();
    assert.equal(await title.inputValue(),"");
    assert.equal(await file.evaluate(input => input.files.length),0);
    await page.getByRole("button",{name:"Edit tenancy",exact:true}).press("Enter");
    await page.getByLabel("Tenancy status",{exact:true}).selectOption("ended");
    await page.getByRole("button",{name:"Save tenancy",exact:true}).press("Enter");
    await page.getByText("Tenancy saved.",{exact:true}).waitFor();

    account = tenant;
    await page.goto(origin+"/tenancies");
    const rented = page.getByRole("region",{name:"Properties you rent",exact:true});
    await rented.getByRole("link",{name:home.name,exact:true}).press("Enter");
    await page.getByText("Ended",{exact:true}).waitFor();
    await page.getByRole("link",{name:"View shared documents",exact:true}).click();
    await page.waitForURL(url=>url.hash==="#shared-documents");
    assert.equal(await docs.getByRole("button",{name:"Share document",exact:true}).count(),0);
    assert.equal(await docs.getByRole("link",{name:"Download Old lease",exact:true}).count(),0);
    // WebKit routing can observe the request without emitting a download for a fulfilled attachment.
    const download = browser.browserType().name() === "chromium" ? page.waitForEvent("download") : null;
    const downloadRequest = page.waitForRequest(request => request.url() === origin+documentPath && request.method() === "GET");
    await docs.getByRole("link",{name:"Download Signed lease",exact:true}).click();
    await downloadRequest;
    const fetchDocument = () => page.evaluate(async (url) => {
      const response = await fetch(url);
      return {status:response.status,cache:response.headers.get("Cache-Control"),content:await response.text()};
    }, documentPath);
    assert.deepEqual(await fetchDocument(),{status:200,cache:"private, no-store",content:bytes.toString()});
    if (download) assert.equal((await download).suggestedFilename(),"lease.pdf");
    await fits();

    account = {...tenant,_id:"outsider"};
    await page.goto(origin+"/tenancies/"+id);
    await page.getByRole("alert").filter({hasText:"Tenancy not found"}).waitFor();
    assert.equal(await docs.count(),0);
    const denied = await fetchDocument();
    assert.equal(denied.status,404);
    assert.equal(denied.cache,"private, no-store");
    assert.doesNotMatch(denied.content,/%PDF|Signed lease/);

    account = landlord;
    await page.goto(origin+"/tenancies/"+id);
    await docs.getByRole("button",{name:"Remove Signed lease",exact:true}).press("Enter");
    await docs.getByRole("button",{name:"Confirm removal",exact:true}).press("Enter");
    await page.getByText("Document removed.",{exact:true}).waitFor();
    assert.equal(await docs.getByRole("link",{name:"Download Signed lease",exact:true}).count(),0);
  } finally {
    await page.close();
  }
}

(async () => {
  for (const [name,engine,options] of [["iPhone WebKit",webkit,devices["iPhone 15"]],["Laptop Chromium",chromium,{viewport:{width:1280,height:720}}]]) {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage(options);
      page.setDefaultTimeout(12000);
      page.on("pageerror", error => console.log("PAGE ERROR",error.stack));
      page.on("console", message => { if(message.type()==="error") console.log("BROWSER ERROR",message.text()); });
      let account = user;
      const teammate = {_id:"000000000000000000000006",username:"Sana",email:"sana@example.test",memberRole:"agent"};
      const inquiry = {_id:"000000000000000000000005",name:"Buyer inquiry",message:"Is this home still available?",phone:"+923001234567",email:"inquiry@example.test",status:"new",createdAt:"2026-12-18T08:00:00Z",listingRef:home};
      let submittedInquiry = null;
      let inquiryAttempts = 0;
      let inboxManager = true;
      let assignedTo = null;
      let listingLoadFailed = false;
      let activeRentalStatus = "active";
      let formListing;
      let uploadAttempts = 0;
      let createAttempts = 0;
      let editLoadAttempts = 0;
      let editAttempts = 0;
      const draftId = "000000000000000000000004";
      const uploadedPhoto = "/uploads/courtyard-fixture.png";
      const createPhotoUrl = origin + "/uploads/courtyard-pasted-create.png";
      const editPhotoUrl = origin + "/uploads/courtyard-pasted-edit.png";
      const photoBytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ioAAAAASUVORK5CYII=", "base64");
      await page.route("**/uploads/courtyard-*.png", route => route.fulfill({contentType:"image/png",body:photoBytes}));
      let signedIn = false;
      let savedSearches = [];
      let favorite = true;
      await page.route("**/api/**", async route => {
        const path = new URL(route.request().url()).pathname;
        const method = route.request().method();
        if (path === "/api/company/courtyard-realty") return route.fulfill({json:{name:"Courtyard Realty",city:"Peshawar",country:"PK",description:"Local rental agency",listings:[]}});
        if (path === "/api/admin/users") return route.fulfill({json:[]});
        if (path === "/api/admin/reports") return route.fulfill({json:{reports:[],total:0}});
        if (path === "/api/company/me") return route.fulfill({json:{name:"Courtyard Realty",city:"Peshawar",country:"PK",slug:"courtyard-realty",approvalStatus:"approved",isManager:inboxManager,members:[teammate]}});
        if (path === "/api/inquiry" && method === "POST") {
          const body = route.request().postDataJSON();
          assert.deepEqual(body,{listingId:id,name:inquiry.name,phone:inquiry.phone,email:inquiry.email,message:inquiry.message,website:""});
          if (++inquiryAttempts === 1) {
            return route.fulfill({status:503,json:{message:"Inquiry temporarily unavailable"}});
          }
          if (submittedInquiry) return route.fulfill({json:{success:true,duplicate:true}});
          const { name, phone, email, message } = body;
          submittedInquiry = {...inquiry,name,phone,email,message};
          return route.fulfill({status:201,json:{success:true,inquiry:{_id:inquiry._id,status:"new",createdAt:inquiry.createdAt}}});
        }
        if (path === "/api/inquiry") {
          const search = new URL(route.request().url()).searchParams.get("search");
          return route.fulfill({json:{inquiries:!submittedInquiry || (search && !submittedInquiry.name.toLowerCase().includes(search.toLowerCase())) ? [] : [{...submittedInquiry,assignedTo}]}});
        }
        if (path === "/api/inquiry/"+inquiry._id+"/assign" && method==="PATCH") {
          assert.equal(route.request().postDataJSON().assignedTo,teammate._id);
          assignedTo=teammate;
          return route.fulfill({json:{...submittedInquiry,assignedTo}});
        }
        if (path === "/api/inquiry/"+inquiry._id) return route.fulfill({json:{...submittedInquiry,assignedTo}});
        if (path === "/api/auth/signin") { signedIn = true; return route.fulfill({ json:user }); }
        if (path === "/api/auth/me") return route.fulfill(signedIn ? {json:account} : {status:401,json:{}});
        if (path === "/api/user/favorites") return route.fulfill({json:{ids:favorite?[id]:[],listings:favorite?[home]:[]}});
        if (path === "/api/listing/"+id+"/favorite") { favorite=false; return route.fulfill({json:{ids:[],favoriteCount:0}}); }
        if (path === "/api/locations/countries") return route.fulfill({json:[{code:"PK",name:"Pakistan"}]});
        if (path === "/api/locations/regions" || path === "/api/locations/cities") return route.fulfill({json:[]});
        if (path === "/api/listing/upload") {
          uploadAttempts++;
          if (uploadAttempts !== 2) return route.fulfill({status:503,json:{message:"Photo upload temporarily unavailable"}});
          return route.fulfill({json:{images:[uploadedPhoto]}});
        }
        if (path === "/api/listing/create" && method==="POST") {
          createAttempts++;
          if (createAttempts === 1) return route.fulfill({status:400,json:{message:"Please check the property details"}});
          formListing = {...route.request().postDataJSON(),_id:draftId,userRef:user._id,listingStatus:"pending"};
          assert.deepEqual(formListing.images,[uploadedPhoto,createPhotoUrl]);
          return route.fulfill({status:201,json:formListing});
        }
        if (path === "/api/listing/"+draftId+"/availability" && method==="PATCH") {
          formListing.availabilityConfirmedAt = "2026-12-19T12:00:00.000Z";
          return route.fulfill({json:{availabilityConfirmedAt:formListing.availabilityConfirmedAt}});
        }
        if (path === "/api/listing/"+draftId+"/public") return route.fulfill({json:{listing:formListing}});
        if (path === "/api/listing/"+draftId) {
          editLoadAttempts++;
          if (editLoadAttempts === 1) return route.fulfill({status:503,json:{message:"Listing temporarily unavailable"}});
          return route.fulfill({json:formListing});
        }
        if (path === "/api/listing/update/"+draftId && method==="PUT") {
          editAttempts++;
          if (editAttempts === 1) return route.fulfill({status:400,json:{message:"Please check the updated details"}});
          formListing = {...formListing,...route.request().postDataJSON(),listingStatus:"active"};
          assert.deepEqual(formListing.images,[uploadedPhoto,createPhotoUrl,editPhotoUrl]);
          return route.fulfill({json:formListing});
        }
        if (path === "/api/dashboard/summary") {
          return route.fulfill({json:{
            seller:{listings:{total:2,active:1,pending:1,phoneReveals:0},unreadInquiries:0,recentListings:[{...home,listingStatus:"pending"}]},
            ...(account.role==="company" ? {company:{hasCompany:false,listings:{total:0},teamSize:0,inquiries:0}} : {}),
          }});
        }
        if (path === "/api/listing/mine") {
          if (account.role === "owner" && !listingLoadFailed) {
            listingLoadFailed = true;
            return route.fulfill({status:503,json:{message:"Listings temporarily unavailable"}});
          }
          return route.fulfill({json:{listings:[
            {...home,listingStatus:"pending"},
            {...home,_id:"000000000000000000000003",name:"Active courtyard rental",listingStatus:activeRentalStatus,sellerMayReactivate:activeRentalStatus==="rented"},
          ]}});
        }
        if (path === "/api/listing/000000000000000000000003/status" && method === "PATCH") {
          activeRentalStatus = route.request().postDataJSON().status;
          assert.equal(activeRentalStatus,"rented");
          return route.fulfill({json:{...home,_id:"000000000000000000000003",name:"Active courtyard rental",listingStatus:activeRentalStatus,sellerMayReactivate:activeRentalStatus==="rented"}});
        }
        if (path === "/api/listing/"+id+"/public") {
          return route.fulfill({json:{
            listing:{...home,listingStatus:"active",availabilityConfirmedAt:confirmationDate,
              rentalDeposit:2400,rentalAgentFee:200,images:[uploadedPhoto,uploadedPhoto,uploadedPhoto]},
            poster:{username:"Sana Khan"},
          }});
        }
        if (path === "/api/listing/"+id) return route.fulfill({json:{...home,listingStatus:"pending",userRef:user._id}});
        if (path === "/api/listing/get") {
          const type = new URL(route.request().url()).searchParams.get("type");
          const listings = type === "sale" ? [saleHome] : [
            {...home,listingStatus:"active",availabilityConfirmedAt:confirmationDate},
            unconfirmedHome,
          ];
          return route.fulfill({json:{listings,total:listings.length}});
        }
        if (path === "/api/user/saved-searches" && method==="POST") {
          savedSearches=[{_id:id,...route.request().postDataJSON()}];
          return route.fulfill({status:201,json:savedSearches[0]});
        }
        if (path === "/api/user/saved-searches") return route.fulfill({json:{savedSearches}});
        if (path === "/api/user/saved-searches/"+id && method==="DELETE") {savedSearches=[];return route.fulfill({status:204});}
        return route.fulfill({json:{db:true,rates:{USD:1,EUR:0.9},countries:[],companies:[]}});
      });
      const fits = async () => {
        const overflow = await page.evaluate(() => {
          if (document.documentElement.scrollWidth <= innerWidth) return [];
          return [...document.querySelectorAll("body *")].filter(element => {
            const bounds = element.getBoundingClientRect();
            return bounds.right > innerWidth + 1;
          }).slice(0,8).map(element => element.tagName + "." + element.getAttribute("class"));
        });
        assert.deepEqual(overflow,[],`Horizontal overflow at ${page.url()}`);
      };
      await page.goto(origin+"/sign-up");
      await page.locator(".buyer-auth-panel").getByRole("heading",{level:1}).waitFor();
      await fits();
      await page.goto(origin+"/forgot-password");
      await page.locator(".buyer-auth-panel").getByRole("button",{name:"Send reset link"}).waitFor();
      await fits();
      await page.goto(origin+"/reset-password");
      await page.locator(".buyer-auth-panel").getByRole("link",{name:"Request a new reset link"}).waitFor();
      await fits();
      await page.goto(origin+"/reset-password#token="+"a".repeat(43));
      await page.locator(".buyer-auth-panel").getByLabel("New password",{exact:true}).waitFor();
      await page.getByLabel("New password",{exact:true}).fill("fixture-password");
      await page.getByLabel("Confirm new password",{exact:true}).fill("another-password");
      await page.getByRole("button",{name:"Reset password",exact:true}).click();
      await page.getByRole("alert").filter({hasText:/passwords don’t match/}).waitFor();
      await fits();

      const params = { searchTerm:"Peshawar",type:"rent",beds:"3",minPrice:"800",maxPrice:"1600",priceCurrency:"USD",sort:"price_asc" };
      await page.goto(origin+"/");
      await page.getByRole("heading",{name:"Find a place to call home"}).waitFor();
      await page.locator(".market-card-collection").filter({hasText:"Courtyard home"}).waitFor();
      assert.equal(await page.locator(".market-card-collection").filter({hasText:"Courtyard home"}).count(),1);
      const logoMark = await page.getByRole("banner").locator(".courtyard-mark path").getAttribute("d");
      assert.equal(await page.getByRole("contentinfo").locator(".courtyard-mark path").getAttribute("d"),logoMark);
      const services = page.getByRole("region",{name:"Property services"});
      for (const [title, category] of [["Plumbers","plumbing"],["Electricians","electrical"],["CCTV and alarms","cctv_alarms"]]) {
        assert.equal(await services.getByRole("link",{name:new RegExp(title)}).getAttribute("href"),"/providers?category="+category);
      }
      await fits();
      await page.getByRole("searchbox",{name:"Search properties"}).fill("Peshawar");
      await page.getByRole("button",{name:"Find homes"}).click();
      await page.waitForURL(url=>url.searchParams.get("type")==="rent"&&url.searchParams.get("searchTerm")==="Peshawar");

      await page.goto(origin+"/?searchTerm=Peshawar&type=rent&beds=3&sort=price_asc&priceCurrency=USD");
      await page.getByRole("heading",{name:/Rentals matching/}).waitFor();
      const filtersToggle = page.getByRole("button",{name:/^Filters/});
      if (await filtersToggle.isVisible()) {
        await filtersToggle.click();
        await page.waitForFunction(() => document.activeElement?.id === "search-filters-heading");
        await page.keyboard.press("Escape");
        assert.equal(await filtersToggle.getAttribute("aria-expanded"),"false");
        await filtersToggle.click();
        await page.waitForFunction(() => document.activeElement?.id === "search-filters-heading");
      }
      const minPrice = page.getByRole("spinbutton",{name:"Minimum price"});
      const maxPrice = page.getByRole("spinbutton",{name:"Maximum price"});
      await minPrice.fill("800");
      await maxPrice.fill("500");
      assert.equal(await minPrice.inputValue(),"800");
      assert.equal(await maxPrice.inputValue(),"500");
      const applyFilters = page.getByRole("button",{name:"Apply filters",exact:true});
      const submitFilters = () => options.hasTouch ? applyFilters.tap() : applyFilters.click();
      await submitFilters();
      await page.getByText("Maximum price must be at least the minimum price.",{exact:true}).waitFor();
      await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Maximum price");
      assert.equal(await minPrice.inputValue(),"800");
      await maxPrice.fill("1600");
      await submitFilters();
      await page.waitForURL(url=>Object.entries(params).every(([key,value])=>url.searchParams.get(key)===value));
      const confirmedCard = page.locator(".market-card-result").filter({hasText:"Courtyard home"});
      await confirmedCard.getByText("Availability last confirmed by seller", {exact:false}).waitFor();
      assert.equal(await confirmedCard.locator("time").getAttribute("datetime"), confirmationDate);
      assert.match(await confirmedCard.locator("time").innerText(), /Dec 19, 2026/);
      const unconfirmedCard = page.locator(".market-card-result").filter({hasText:"Unconfirmed rental"});
      await unconfirmedCard.getByText("Availability has not been confirmed.", {exact:true}).waitFor();
      assert.equal(await unconfirmedCard.locator("time").count(), 0);
      await fits();

      await confirmedCard.getByRole("link",{name:"Courtyard home",exact:true}).last().click();
      await page.getByRole("heading",{name:"Courtyard home",exact:true}).waitFor();
      const gallery = page.getByRole("region",{name:"Property photos"});
      await gallery.getByRole("button",{name:"Next photo"}).click();
      await gallery.getByText("2 / 3",{exact:true}).waitFor();
      const costs = page.getByRole("region",{name:"Rental costs and availability"});
      await costs.getByText("Deposit",{exact:true}).waitFor();
      await costs.getByText("Agent fee",{exact:true}).waitFor();
      assert.equal(await costs.locator("time").getAttribute("datetime"),confirmationDate);
      const openInquiry = page.getByRole("button",{name:"Send inquiry",exact:true});
      const dialog = page.getByRole("dialog",{name:"Send an inquiry"});
      const fillInquiry = async () => {
        if (options.hasTouch) await openInquiry.tap();
        else await openInquiry.click();
        await dialog.getByLabel("Your name").fill(inquiry.name);
        await dialog.getByLabel("Phone",{exact:true}).fill(inquiry.phone);
        await dialog.getByLabel("Email (optional)").fill(inquiry.email);
        await dialog.getByLabel("Message",{exact:true}).fill(inquiry.message);
      };
      const sendInquiry = dialog.getByRole("button",{name:"Send inquiry",exact:true});
      const submitInquiry = () => options.hasTouch ? sendInquiry.tap() : sendInquiry.click();
      await fillInquiry();
      await submitInquiry();
      await dialog.getByRole("alert").filter({hasText:"Inquiry temporarily unavailable"}).waitFor();
      assert.equal(await dialog.getByLabel("Message",{exact:true}).inputValue(),inquiry.message);
      assert.equal(await dialog.getByLabel("Phone",{exact:true}).inputValue(),inquiry.phone);
      await submitInquiry();
      await dialog.getByRole("status").filter({hasText:/^Inquiry sent$/}).waitFor();
      const done = dialog.getByRole("button",{name:"Done"});
      await page.waitForFunction(() => document.activeElement?.textContent === "Done");
      await done.click();
      await fillInquiry();
      await submitInquiry();
      await dialog.getByRole("status").filter({hasText:"Inquiry already sent"}).waitFor();
      assert.equal(inquiryAttempts,3);
      await done.click();
      assert.equal(await page.getByRole("banner").locator(".courtyard-mark path").getAttribute("d"),logoMark);
      await fits();
      await page.getByRole("link",{name:"Back to listings"}).click();
      await page.waitForURL(url=>url.pathname==="/"&&Object.entries(params).every(([k,v])=>url.searchParams.get(k)===v));
      console.log("PASS Courtyard homepage, rental search, and rental detail "+name);

      await page.goto(origin+"/?type=sale");
      const saleCard = page.locator(".market-card-result").filter({hasText:"Home for sale"});
      await saleCard.waitFor();
      assert.equal(await saleCard.getByText(/Availability/).count(), 0);
      await fits();

      await page.goto(origin+"/?"+new URLSearchParams(params));
      await page.getByRole("link",{name:"Sign in to save search"}).press("Enter");
      await page.reload();
      await page.getByRole("heading",{name:"Sign in",exact:true}).waitFor();
      await fits();
      await page.locator("#email").fill(user.email);
      await page.locator("#password").fill("fixture-password");
      await page.locator("form").filter({has:page.locator("#password")}).getByRole("button",{name:"Sign in",exact:true}).press("Enter");
      await page.waitForURL(url => url.pathname==="/" && Object.entries(params).every(([k,v])=>url.searchParams.get(k)===v));
      await page.getByRole("button",{name:"Save search",exact:true}).press("Enter");
      await page.getByLabel("Search name",{exact:true}).fill("Peshawar budget");
      await page.getByRole("button",{name:"Save this search",exact:true}).press("Enter");
      await page.getByText("Search saved.",{exact:true}).waitFor();
      await page.getByRole("link",{name:"Saved searches",exact:true}).first().press("Enter");
      await page.getByRole("heading",{name:"Peshawar budget",exact:true}).waitFor();
      await page.getByRole("link",{name:"Open search: Peshawar budget"}).press("Enter");
      await page.waitForURL(url=>url.pathname==="/"&&Object.entries(params).every(([k,v])=>url.searchParams.get(k)===v));
      await page.goto(origin+"/saved");
      await page.getByRole("link",{name:"Courtyard home",exact:true}).first().waitFor();
      await fits();
      await page.getByRole("button",{name:"Remove from saved",exact:true}).press("Enter");
      await page.getByRole("heading",{name:"No saved properties yet",exact:true}).waitFor();
      await page.goto(origin+"/saved?view=searches");
      await page.getByRole("button",{name:"Delete search: Peshawar budget"}).press("Enter");
      await page.getByRole("heading",{name:"No saved searches yet",exact:true}).waitFor();
      await page.goto(origin+"/profile");
      await page.getByRole("heading",{name:"Account settings",exact:true}).waitFor();
      assert.equal(await page.locator(".buyer-profile").count(),1);
      await fits();
      account = {...user,role:"owner"};
      await page.goto(origin+"/dashboard");
      const workspace = page.getByRole("region",{name:"Seller dashboard"});
      await workspace.getByRole("link",{name:/Pending review/}).press("Enter");
      await page.waitForURL(url => url.searchParams.get("listingStatus")==="pending" && url.hash==="#my-listings");
      const listings = page.getByRole("region",{name:"My listings"});
      await listings.getByText("Listings temporarily unavailable",{exact:true}).waitFor();
      await listings.getByRole("button",{name:"Try again"}).press("Enter");
      await listings.getByRole("article").getByText("Pending review",{exact:true}).waitFor();
      assert.equal(await listings.getByText("Active courtyard rental",{exact:true}).count(),0);
      await listings.getByLabel("Listing status").selectOption("active");
      await listings.getByText("Active courtyard rental",{exact:true}).waitFor();
      await listings.getByLabel("Listing status").selectOption("pending");
      await listings.getByRole("link",{name:"Edit listing",exact:true}).press("Enter");
      await page.waitForURL(origin+"/update-listing/"+id);
      await page.getByRole("heading",{name:"Update listing",exact:true}).waitFor();
      await fits();
      await page.getByRole("button",{name:"Cancel",exact:true}).press("Enter");
      const pending = url => url.pathname==="/profile" && url.searchParams.get("listingStatus")==="pending" && url.hash==="#my-listings";
      await page.waitForURL(pending);
      const pendingListing = listings.getByRole("link",{name:"Courtyard home",exact:true}).last();
      await pendingListing.press("Enter");
      await page.getByRole("link",{name:"Back to My Listings"}).waitFor();
      await page.goBack();
      await page.waitForURL(pending);
      await pendingListing.press("Enter");
      await page.getByRole("link",{name:"Back to My Listings"}).press("Enter");
      await page.waitForURL(pending);
      assert.equal(await listings.getByLabel("Listing status").inputValue(),"pending");
      assert.equal(await listings.getByText("Active courtyard rental",{exact:true}).count(),0);
      for (const role of ["agent","company"]) {
        account = {...user,role};
        await page.goto(origin+"/dashboard");
        if (role === "company") {
          await page.getByRole("navigation",{name:"Workspace shortcuts"}).getByRole("link",{name:"Agency workspace"}).waitFor();
        }
        await workspace.getByRole("link",{name:/Live listings/}).press("Enter");
        await listings.getByText("Active courtyard rental",{exact:true}).waitFor();
        await listings.getByRole("button",{name:"Mark rented",exact:true}).waitFor();
        await fits();
      }
      account = {...user,role:"owner"};
      await listings.getByRole("button",{name:"Mark rented",exact:true}).press("Enter");
      await listings.getByText("No listings match this status.",{exact:true}).waitFor();
      await listings.getByLabel("Listing status").selectOption("rented");
      await listings.getByRole("article").getByText("Rented",{exact:true}).waitFor();
      await listings.getByRole("button",{name:"Reactivate",exact:true}).waitFor();
      console.log("PASS seller workspaces "+name);
      await page.goto(origin+"/company");
      await page.getByRole("heading",{name:"Courtyard Realty"}).waitFor();
      const agencyNav = page.getByRole("navigation",{name:"Agency sections"});
      await agencyNav.getByRole("link",{name:"Invitations"}).click();
      await page.waitForURL(url=>url.hash==="#agency-invitations");
      await page.getByRole("region",{name:"Invite an agent"}).getByLabel("Agent email").waitFor();
      await page.getByRole("region",{name:"Team (1)"}).getByText("Sana",{exact:true}).waitFor();
      await fits();
      await page.getByRole("link",{name:"Shared inbox"}).click();
      await page.waitForURL(origin+"/inbox");
      const searchInbox=page.getByRole("searchbox",{name:"Search inquiries"});
      await searchInbox.fill("absent");
      await page.getByText("No inquiries match these filters.",{exact:true}).waitFor();
      await searchInbox.fill("Buyer inquiry");
      await page.getByRole("button",{name:/Buyer inquiry/}).press("Enter");
      const detail=page.getByRole("region",{name:"Inquiry details"});
      await detail.getByText("Is this home still available?",{exact:true}).waitFor();
      assert.equal(await detail.getByRole("link",{name:"Reply by email"}).getAttribute("href"),"mailto:inquiry@example.test");
      await detail.getByLabel("Assign inquiry").selectOption(teammate._id);
      await detail.getByText(/Assigned to Sana/).waitFor();
      await fits();
      await detail.getByRole("button",{name:"Back to inbox"}).press("Enter");
      await page.getByRole("button",{name:/Buyer inquiry/}).waitFor();
      inboxManager=false;
      await page.reload();
      await page.getByRole("button",{name:/Buyer inquiry/}).press("Enter");
      await detail.getByText(/Assigned to Sana/).waitFor();
      assert.equal(await detail.getByLabel("Assign inquiry").count(),0);
      console.log("PASS rental inquiry submission, retry, duplicate feedback, and inbox assignment "+name);
      await page.goto(origin+"/company");
      await page.getByRole("region",{name:"Company profile"}).getByText("Read-only").waitFor();
      assert.equal(await page.getByRole("button",{name:"Save company"}).count(),0);
      assert.equal(await page.getByRole("region",{name:"Invite an agent"}).count(),0);
      await fits();
      console.log("PASS buyer, seller, agency workspace, and inbox "+name);

      await page.goto(origin+"/create-listing");
      await page.getByRole("heading",{name:"Create a listing",exact:true}).waitFor();
      const formNav = page.getByRole("navigation",{name:"Listing form sections"});
      await formNav.getByRole("link",{name:"Photos",exact:true}).click();
      await page.waitForFunction(() => document.activeElement?.id === "listing-photos");
      await fits();
      const title = page.locator("#name");
      const description = page.locator("#description");
      const address = page.locator("#address");
      const price = page.locator("#regularPrice");
      const country = page.getByRole("combobox",{name:"Country",exact:true});
      const submit = page.getByRole("button",{name:"Submit for review",exact:true});
      const photoInput = page.locator('input[type="file"]');
      const photo = {name:"property.png",mimeType:"image/png",buffer:photoBytes};
      await title.fill("Courtyard form rental");
      await description.fill("A furnished property near the main park.");
      await address.fill("42 Courtyard Street");
      await country.selectOption("PK");
      await submit.click();
      await page.getByText("Enter a price greater than 0.",{exact:true}).waitFor();
      await page.waitForFunction(() => document.activeElement?.id === "regularPrice");
      assert.equal(await title.inputValue(),"Courtyard form rental");
      assert.equal(await description.inputValue(),"A furnished property near the main park.");
      assert.equal(await address.inputValue(),"42 Courtyard Street");
      assert.equal(await country.inputValue(),"PK");
      assert.equal(createAttempts,0);
      await price.fill("1350");
      await page.getByLabel("Deposit (optional)").fill("500.25");
      await page.getByLabel("Agent fee (optional)").fill("0");
      await photoInput.setInputFiles(photo);
      await page.getByText("Photo upload temporarily unavailable",{exact:true}).waitFor();
      assert.equal(await submit.isDisabled(),true);
      assert.equal(await page.getByRole("button",{name:"Choose photos",exact:true}).isDisabled(),true);
      await page.getByText("1 photo is ready to retry.",{exact:true}).waitFor();
      assert.equal(await title.inputValue(),"Courtyard form rental");
      assert.equal(await price.inputValue(),"1350");
      await page.getByRole("button",{name:"Retry upload",exact:true}).click();
      await page.getByAltText("Listing photo 1",{exact:true}).waitFor();
      await fits();
      const pastedPhoto = page.locator("#imageUrls");
      await pastedPhoto.fill(createPhotoUrl);
      await submit.click();
      await page.getByText("Add the pasted photo URLs or clear the field before saving.",{exact:true}).waitFor();
      await page.waitForFunction(() => document.activeElement?.id === "imageUrls");
      assert.equal(await pastedPhoto.inputValue(),createPhotoUrl);
      assert.equal(createAttempts,0);
      const addPhotoUrls = page.getByRole("button",{name:"Add image URLs",exact:true});
      await addPhotoUrls.click();
      await page.getByAltText("Listing photo 2",{exact:true}).waitFor();
      await submit.click();
      await page.getByText("Please check the property details",{exact:true}).waitFor();
      assert.equal(await price.inputValue(),"1350");
      await page.getByAltText("Listing photo 1",{exact:true}).waitFor();
      await submit.click();
      const receipt = page.getByRole("status").filter({hasText:"Listing saved"});
      await receipt.getByText("Pending review",{exact:true}).waitFor();
      await page.waitForFunction(() => document.activeElement?.textContent.includes("Listing saved"));

      formListing.listingStatus = "active";
      await page.goto(origin+"/update-listing/"+draftId);
      await page.getByRole("button",{name:"Try again",exact:true}).click();
      await page.getByRole("heading",{name:"Update listing",exact:true}).waitFor();
      await formNav.getByRole("link",{name:"Pricing and availability",exact:true}).click();
      await page.waitForFunction(() => document.activeElement?.id === "listing-pricing");
      const save = page.getByRole("button",{name:"Save changes",exact:true});
      await price.fill("");
      await save.click();
      await page.getByText("Enter a price greater than 0.",{exact:true}).waitFor();
      await page.waitForFunction(() => document.activeElement?.id === "regularPrice");
      assert.equal(await title.inputValue(),"Courtyard form rental");
      await page.getByAltText("Listing photo 1",{exact:true}).waitFor();
      await price.fill("1500");
      await photoInput.setInputFiles(photo);
      await page.getByText("Photo upload temporarily unavailable",{exact:true}).waitFor();
      assert.equal(await price.inputValue(),"1500");
      await page.getByAltText("Listing photo 1",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Discard failed photos",exact:true}).click();
      await pastedPhoto.fill(editPhotoUrl);
      await save.click();
      await page.getByText("Add the pasted photo URLs or clear the field before saving.",{exact:true}).waitFor();
      assert.equal(await pastedPhoto.inputValue(),editPhotoUrl);
      assert.equal(await price.inputValue(),"1500");
      assert.equal(editAttempts,0);
      await page.getByAltText("Listing photo 1",{exact:true}).waitFor();
      await page.getByAltText("Listing photo 2",{exact:true}).waitFor();
      await addPhotoUrls.click();
      await page.getByAltText("Listing photo 3",{exact:true}).waitFor();
      await save.click();
      await page.getByText("Please check the updated details",{exact:true}).waitFor();
      assert.equal(await price.inputValue(),"1500");
      await save.click();
      await receipt.getByText("Live",{exact:true}).waitFor();
      assert.equal(formListing.regularPrice,"1500");
      const rentalCosts = page.getByRole("region",{name:"Rental costs and availability"});
      await rentalCosts.getByText("Monthly rent",{exact:true}).waitFor();
      await rentalCosts.getByText(/USD\s+500\.25/).waitFor();
      await rentalCosts.getByText(/USD\s+0\.00/).waitFor();
      await rentalCosts.getByText("Availability has not been confirmed.",{exact:true}).waitFor();
      await rentalCosts.getByRole("button",{name:"Confirm still available",exact:true}).click();
      await rentalCosts.getByText(/Availability last confirmed by the seller/).waitFor();
      assert.equal(await rentalCosts.locator("time").getAttribute("datetime"),"2026-12-19T12:00:00.000Z");
      await fits();
      console.log("PASS listing form validation, photo recovery, and save status "+name);
      for (const [route,heading] of [
        ["/company/join","Invitation link missing"],
        ["/company/courtyard-realty","Courtyard Realty"],
        ["/about","A simpler way to find, list, and compare property."],
        ["/missing-courtyard-page","Page not found"],
      ]) {
        await page.goto(origin+route);
        await page.getByRole("heading",{name:heading,exact:true}).waitFor();
        await fits();
      }
      account = {...user,role:"admin"};
      await page.goto(origin+"/admin");
      await page.getByRole("heading",{name:"Admin dashboard",exact:true}).waitFor();
      const queues = page.getByRole("group",{name:"Moderation queues"});
      assert.equal(await queues.getByRole("button",{name:"Listings"}).getAttribute("aria-pressed"),"true");
      await queues.getByRole("button",{name:"Reports"}).click();
      await queues.getByRole("button",{name:"Reports",pressed:true}).waitFor();
      await fits();
      await checkServiceJourney(browser, options);
      console.log("PASS customer and provider service journeys "+name);
      await checkTenancyJourney(browser, options);
      console.log("PASS landlord and tenant document journeys "+name);
    } finally { await browser.close(); }
  }
})().catch(error=>{ console.error(error); process.exitCode=1; });
