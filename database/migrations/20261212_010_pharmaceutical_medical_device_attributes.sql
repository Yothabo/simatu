BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('device_type','Medical device type','select',NULL::text,'{"options":["pulse_oximeter","blood_glucose_meter","blood_pressure_monitor","nebuliser","thermometer","scale","peak_flow_meter","other"],"audience":"public"}'::jsonb,false,380),
    ('measurement_type','Measurement or function','select',NULL,'{"options":["oxygen_saturation_pulse","blood_glucose","blood_pressure_pulse","temperature","nebulisation","body_weight","airflow","not_applicable"],"audience":"public"}'::jsonb,false,390),
    ('power_source','Power source','select',NULL,'{"options":["battery","rechargeable","mains","battery_and_mains","not_applicable","not_specified"],"audience":"public"}'::jsonb,false,400),
    ('included_accessories','Included accessories','text',NULL,'{"maxLength":1200,"audience":"public"}'::jsonb,false,410),
    ('device_measurement_features','Device features','text',NULL,'{"maxLength":1500,"audience":"public"}'::jsonb,false,420),
    ('cuff_range','Cuff or fitting range','text',NULL,'{"maxLength":300,"audience":"public"}'::jsonb,false,430),
    ('device_warranty','Warranty information','text',NULL,'{"maxLength":300,"audience":"public"}'::jsonb,false,440),
    ('device_warnings','Device precautions','text',NULL,'{"maxLength":1500,"audience":"public","verifiedOnly":true}'::jsonb,false,450)
)
INSERT INTO public.product_attribute_definitions
  (attribute_key,label,data_type,scope,unit,validation,is_required,sort_order,is_active)
SELECT attribute_key,label,data_type,'system',unit,validation,is_required,sort_order,TRUE
FROM definitions
ON CONFLICT (attribute_key) WHERE scope='system'
DO UPDATE SET label=EXCLUDED.label,data_type=EXCLUDED.data_type,unit=EXCLUDED.unit,
              validation=EXCLUDED.validation,is_active=TRUE,updated_at=NOW();

INSERT INTO public.marketplace_attribute_rules
  (marketplace_category_id,marketplace_subcategory_id,definition_id,is_required,
   is_filterable,show_on_card,show_in_detail,is_variant_defining,sort_order,is_active)
SELECT c.id,s.id,d.id,FALSE,
       d.attribute_key='device_type',
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='medical-devices-diagnostics'
JOIN public.product_attribute_definitions d
  ON d.scope='system'
 AND d.attribute_key IN ('device_type','measurement_type','power_source','included_accessories',
                         'device_measurement_features','cuff_range','device_warranty',
                         'device_warnings','dosage_form')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-049',
     'Braun Pulse Oximeter 1 is a fingertip pulse oximeter with a backlit, rotating OLED display. Braun Health lists measurements for oxygen saturation (SpO₂), pulse rate and pulse amplitude. The box includes the oximeter, lanyard, owner’s manual and two batteries. The manufacturer lists this model for adults over 18 years.'),
    ('SIM-PHARM-20261209-045',
     'Clicks Biomine Blood Glucose Monitoring System (Bionime GM550) is a self-testing meter with auto-coding, a 5-second result and memory for 500 readings with 1-, 7-, 14-, 30- and 90-day averages. The kit includes the meter, lancing device and 10 disposable lancets. Test strips are not included and must be purchased separately.'),
    ('SIM-PHARM-20261209-046',
     'Clicks Large Screen Arm Blood Pressure Monitor is a portable digital upper-arm monitor for measuring blood pressure and pulse rate. It includes an adjustable cuff for arm circumferences from 22 cm to 42 cm, a storage pouch and four AAA batteries. Product information lists an extra-large screen, irregular-heartbeat detection and memory for two users with up to 250 readings each.'),
    ('SIM-PHARM-20261209-050',
     'Clicks Piston Nebuliser is a compressor nebuliser supplied with adult and child masks, a mouthpiece, tubing, an ampoule and five spare filters. It delivers prescribed medicine or saline as an aerosol. Read the instruction manual before first use and clean the components after each use as directed.'),
    ('SIM-PHARM-20261209-047',
     'Clicks Wrist Blood Pressure Monitor is a rechargeable digital wrist monitor for measuring blood pressure and pulse rate. It fits wrist circumferences from 13.5 cm to 21.5 cm and includes a storage container and USB charging cable. Product information lists irregular-heartbeat detection, a backlit display and memory for two users with up to 60 readings each.'),
    ('SIM-PHARM-20261209-048',
     'Contour Plus Elite is a blood glucose monitoring system with a large display, smartLIGHT target-range indicator and Second-Chance Sampling. The Clicks kit includes the meter, five Contour Plus test strips, a Microlet Next lancing device, five lancets, a carrying case, user guides and a logbook. Use only compatible Contour Plus test strips and follow the supplied instructions.'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; measurement accuracy, device classification and performance claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; device classification, included accessories and performance claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; measurement accuracy and device specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; meter compatibility, accuracy and included accessories have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; accuracy, age suitability and device specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; size, materials and device compatibility have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; measurement range, accuracy and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; measurement accuracy, age suitability and device classification have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; acoustic performance, materials and device classification have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-049','1 unit'),
    ('SIM-PHARM-20261209-045','1 pack'),
    ('SIM-PHARM-20261209-046','1 pack'),
    ('SIM-PHARM-20261209-050','1 pack'),
    ('SIM-PHARM-20261209-047','1 pack'),
    ('SIM-PHARM-20261209-048','1 pack'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-02','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-06','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-05','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-04','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-01','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-08','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-07','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-03','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-09','1 unit')
)
UPDATE public.marketplace_product_variants v
SET name=x.package_size,
    options=COALESCE(v.options,'{}'::jsonb) || jsonb_build_object('package_size',x.package_size),
    updated_at=NOW()
FROM public.marketplace_products p
JOIN product_content x ON x.sku=p.sku
WHERE v.marketplace_product_id=p.id AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-049','1 unit'),
    ('SIM-PHARM-20261209-045','1 pack'),
    ('SIM-PHARM-20261209-046','1 pack'),
    ('SIM-PHARM-20261209-050','1 pack'),
    ('SIM-PHARM-20261209-047','1 pack'),
    ('SIM-PHARM-20261209-048','1 pack'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-02','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-06','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-05','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-04','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-01','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-08','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-07','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-03','1 unit'),
    ('SIM-PHARM-BETA-MEDICAL-DEVICES-DIAGNOSTICS-09','1 unit')
)
INSERT INTO public.marketplace_variant_attribute_values
  (marketplace_product_id,marketplace_variant_id,definition_id,value)
SELECT p.id,v.id,d.id,to_jsonb(x.package_size)
FROM product_content x
JOIN public.marketplace_products p ON p.sku=x.sku AND p.is_test_data IS TRUE
JOIN public.marketplace_product_variants v ON v.marketplace_product_id=p.id
JOIN public.product_attribute_definitions d ON d.scope='system' AND d.attribute_key='package_size'
ON CONFLICT (marketplace_variant_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

WITH product_values(sku,attribute_key,value) AS (
  VALUES
    ('SIM-PHARM-20261209-049','device_type','"pulse_oximeter"'::jsonb),
    ('SIM-PHARM-20261209-045','device_type','"blood_glucose_meter"'::jsonb),
    ('SIM-PHARM-20261209-046','device_type','"blood_pressure_monitor"'::jsonb),
    ('SIM-PHARM-20261209-050','device_type','"nebuliser"'::jsonb),
    ('SIM-PHARM-20261209-047','device_type','"blood_pressure_monitor"'::jsonb),
    ('SIM-PHARM-20261209-048','device_type','"blood_glucose_meter"'::jsonb),
    ('SIM-PHARM-20261209-049','measurement_type','"oxygen_saturation_pulse"'::jsonb),
    ('SIM-PHARM-20261209-045','measurement_type','"blood_glucose"'::jsonb),
    ('SIM-PHARM-20261209-046','measurement_type','"blood_pressure_pulse"'::jsonb),
    ('SIM-PHARM-20261209-050','measurement_type','"nebulisation"'::jsonb),
    ('SIM-PHARM-20261209-047','measurement_type','"blood_pressure_pulse"'::jsonb),
    ('SIM-PHARM-20261209-048','measurement_type','"blood_glucose"'::jsonb),
    ('SIM-PHARM-20261209-049','power_source','"battery"'::jsonb),
    ('SIM-PHARM-20261209-045','power_source','"not_specified"'::jsonb),
    ('SIM-PHARM-20261209-046','power_source','"battery"'::jsonb),
    ('SIM-PHARM-20261209-050','power_source','"mains"'::jsonb),
    ('SIM-PHARM-20261209-047','power_source','"rechargeable"'::jsonb),
    ('SIM-PHARM-20261209-048','power_source','"battery"'::jsonb),
    ('SIM-PHARM-20261209-049','included_accessories','"Lanyard, owner’s manual and two batteries."'::jsonb),
    ('SIM-PHARM-20261209-045','included_accessories','"Meter, lancing device and 10 disposable lancets. Test strips are not included."'::jsonb),
    ('SIM-PHARM-20261209-046','included_accessories','"Monitor, 22–42 cm upper-arm cuff, storage pouch and four AAA batteries."'::jsonb),
    ('SIM-PHARM-20261209-050','included_accessories','"Adult and child masks, mouthpiece, tubing, ampoule and five spare filters."'::jsonb),
    ('SIM-PHARM-20261209-047','included_accessories','"Monitor, wrist cuff, storage container and USB charging cable."'::jsonb),
    ('SIM-PHARM-20261209-048','included_accessories','"Meter, five test strips, Microlet Next lancing device, five lancets, carrying case, user guides and logbook."'::jsonb),
    ('SIM-PHARM-20261209-049','device_measurement_features','"Measures oxygen saturation (SpO₂), pulse rate and pulse amplitude; backlit rotating OLED display."'::jsonb),
    ('SIM-PHARM-20261209-045','device_measurement_features','"5-second result, auto-coding, 500-reading memory and 1-, 7-, 14-, 30- and 90-day averages; 0.75 µL sample."'::jsonb),
    ('SIM-PHARM-20261209-046','device_measurement_features','"Extra-large screen, measurement while inflating, irregular-heartbeat detection and two-user memory with 250 readings each."'::jsonb),
    ('SIM-PHARM-20261209-050','device_measurement_features','"Piston compressor nebuliser for prescribed medicine or saline aerosol delivery."'::jsonb),
    ('SIM-PHARM-20261209-047','device_measurement_features','"Measurement while inflating, irregular-heartbeat detection, backlit display and two-user memory with 60 readings each."'::jsonb),
    ('SIM-PHARM-20261209-048','device_measurement_features','"smartLIGHT target-range indicator, Second-Chance Sampling and compatibility with Contour Plus test strips."'::jsonb),
    ('SIM-PHARM-20261209-046','cuff_range','"Upper-arm circumference: 22–42 cm."'::jsonb),
    ('SIM-PHARM-20261209-047','cuff_range','"Wrist circumference: 13.5–21.5 cm."'::jsonb),
    ('SIM-PHARM-20261209-050','device_warranty','"Clicks lists a 12-month guarantee for electrical merchandise, subject to its warranty terms."'::jsonb),
    ('SIM-PHARM-20261209-049','device_warnings','"Manufacturer lists this model for adults over 18 years. Do not use readings as a substitute for professional diagnosis."'::jsonb),
    ('SIM-PHARM-20261209-046','device_warnings','"For adult use only. This device is not intended to diagnose or treat illness. Confirm measurements with a healthcare practitioner."'::jsonb),
    ('SIM-PHARM-20261209-047','device_warnings','"For adult use only. This device is not intended to diagnose or treat illness. Confirm measurements with a healthcare practitioner."'::jsonb),
    ('SIM-PHARM-20261209-045','device_warnings','"Read the supplied instructions before use. For self-testing and professional use. Keep out of reach of children."'::jsonb)
)
INSERT INTO public.marketplace_product_attribute_values
  (marketplace_product_id,definition_id,value)
SELECT p.id,d.id,x.value
FROM product_values x
JOIN public.marketplace_products p ON p.sku=x.sku AND p.is_test_data IS TRUE
JOIN public.product_attribute_definitions d ON d.scope='system' AND d.attribute_key=x.attribute_key
ON CONFLICT (marketplace_product_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

COMMIT;
