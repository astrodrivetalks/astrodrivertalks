
### Feedback Dec 23


Crypto, Fibernet - Response make Encryption and decryipotion
Open Connect -  OAuth 
Roles Permission 
	Module Dynamic 
		Read - Yes / No
		Write  - Yes / No
		Delete - Yes / No
		Hide  - Yes / No
Audit Log
	- Entire Whole module all CRUD action need to log category wise split and so
		 - updated by name, time , role type
		 - created by name, time, role type
		 - deleted by name, time, role type
	- Mobile Logs
Google Bot

App Astroger
	Calendar
		 - Video
		- Chat 
		- Time Pop
Native App
	-  Customer 
	- Astrologer 



    # Astroger App – Minutes of Meeting (MOM)

## 1. Security & Data Protection

- **Encryption and Decryption:** Implement secure encryption and decryption for all API request and response payloads.
- **Crypto / Fibernet:** Ensure secure communication and data transmission.
- **Open Connect – OAuth:** Implement OAuth-based authentication and authorization for secure access.

## 2. Role & Permission Management

Implement a dynamic, role-based access control (RBAC) system.

Permissions should be configurable at the module and sub-module levels.

| Permission | Access |
|---|---|
| Read | Yes / No |
| Write | Yes / No |
| Delete | Yes / No |
| Hide | Yes / No |

### Requirements

- Permissions should be configurable dynamically.
- Access should be controlled based on assigned roles.
- Restricted modules and actions should not be accessible to unauthorized users.

## 3. Audit Log Management

Implement a centralized audit logging system covering create, update and delete operations in all modules. Read actions are not logged.

### Category-wise Audit Tracking

- Create
- Update
- Delete

### Audit Log Details

- Action performed
- User name
- Timestamp
- Role type
- Module and category details
- Previous and updated values, wherever applicable
- Source (Portal or Mobile) and platform (Web, Android, iOS)
- Page or screen the action came from
- Result (Success or Failed)

### Category-wise Page Split (Portal and Mobile)

Show every page where data can be changed under its category, with separate Create, Update and Delete counts for Portal and Mobile. Selecting a count opens the matching log entries.

| Category | Pages | Portal | Mobile |
|---|---|---|---|
| Sign-in | Sign-in and registration | Yes | Yes |
| Operations | Consultations, Astrologers, Reviews, Support tickets | Yes | No |
| Finance | Transactions, Refunds, Astrologer payouts, Payment providers, Tax rules | Yes | No |
| Growth | Promo codes, Campaigns, Cancellation policies, Loyalty tiers, Services & pricing | Yes | No |
| Content | Horoscopes, Banners, CMS pages, FAQs, Notification templates | Yes | No |
| Access | User Management, Roles & permissions | Yes | No |
| Platform | Tenants, Subscription plans, Feature flags, Regions, Countries, Currencies, Languages | Yes | No |
| My account | Wallet, Consultations, Birth profiles, Support | Yes | Yes |

### Additional Requirements

- Maintain separate category-wise audit logs.
- Implement mobile application activity logs.
- Track all critical user activities across the platform.
- Capture creator, updater, and deleter details for applicable records.

## 4. Google Bot Integration

- Implement Google Bot integration.
- Ensure the required application pages and content are accessible for Google crawling and indexing, wherever applicable.

## 5. Astroger Application – Core Modules

### Calendar Management

Integrate the following appointment and consultation features into the astrologer's calendar:

- Video Consultation
- Chat Consultation
- Time Slot / Time Popup Management
- Appointment Scheduling and Availability Management

## 6. Native Mobile Applications

Develop native mobile applications with two separate user experiences.

### 6.1 Customer Application

- Customer registration and login.
- Astrologer discovery and selection.
- Calendar and appointment booking.
- Video consultation.
- Chat consultation.
- Payment and booking management.

### 6.2 Astrologer Application

- Astrologer registration and login.
- Profile and availability management.
- Calendar and appointment management.
- Video consultation.
- Chat consultation.
- Customer and booking management.

## 7. Overall Implementation Scope

The platform should provide a secure, scalable, and dynamic architecture with:

- Centralized authentication and authorization.
- Secure API communication through encryption and decryption.
- Dynamic role-based access permissions.
- Complete audit and activity tracking.
- Separate native application experiences for Customers and Astrologers.
- Integrated calendar, chat, and video consultation services.

**Expected Outcome:** A unified Astroger ecosystem with secure communication, dynamic access control, complete activity monitoring, and integrated consultation services.
